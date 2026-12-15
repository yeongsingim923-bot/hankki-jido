<?php
// 한끼지도 API 중계 (카페24 → NAS)
//   화면(카페24)에서 부르는 /api/... 요청을 NAS의 Express 서버로 그대로 넘기고, 받은 답을 그대로 돌려줘요.
//   .htaccess가 /api/로 시작하는 주소를 이 파일로 보내요.
//   넘기는 것: 방법(GET · POST · PUT · PATCH · DELETE), 주소 뒤 ?값, 쿠키(로그인), 보내는 내용(JSON · 사진)
//   돌려주는 것: 상태 번호, 쿠키(Set-Cookie), 이동(Location: 카카오 로그인), 사진 같은 파일

// ▼ NAS 서버 주소: 끝에 / 없이 (예: http://123.45.67.89:4002 또는 http://my.nas.com:4002)
const API_BASE = 'http://NAS주소를-넣어-주세요:4002';

// 첫 방문 동네는 상권정보를 받아 오느라 4초쯤 걸릴 수 있어서 넉넉하게
const TIMEOUT_SECONDS = 30;

// 이 파일이 있는 폴더 (맨 위면 '', 하위 폴더면 '/hankki-jido'): 폴더째 올려도 알아서 맞춰요
$folder = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/proxy.php')), '/');

// NAS 서버는 폴더 이름 없이 /api/... 로 받아요 ('/hankki-jido/api/stores' → '/api/stores')
$uri = $_SERVER['REQUEST_URI'] ?? '/';
if ($folder !== '' && strpos($uri, $folder . '/') === 0) $uri = substr($uri, strlen($folder));
if (strpos($uri, '/api/') !== 0) {
    http_response_code(404);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => '찾을 수 없어요']);
    exit;
}
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// ---- 보낼 머리글 ----
$headers = [];
foreach (['HTTP_COOKIE' => 'Cookie', 'HTTP_ACCEPT' => 'Accept', 'HTTP_USER_AGENT' => 'User-Agent', 'HTTP_ACCEPT_LANGUAGE' => 'Accept-Language'] as $key => $name) {
    if (!empty($_SERVER[$key])) $headers[] = $name . ': ' . $_SERVER[$key];
}
$clientIp = $_SERVER['REMOTE_ADDR'] ?? '';
$headers[] = 'X-Forwarded-For: ' . $clientIp;
$headers[] = 'X-Forwarded-Proto: ' . ((!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http');
$headers[] = 'Expect:'; // 큰 사진을 보낼 때 curl이 기다리지 않게

// ---- 보낼 내용 ----
$contentType = $_SERVER['CONTENT_TYPE'] ?? '';
$body = null;
if (!in_array($method, ['GET', 'HEAD'], true)) {
    $raw = file_get_contents('php://input');
    if ($raw !== '' && $raw !== false) {
        // 받은 그대로 넘겨요 (JSON, 그리고 .user.ini가 적용돼 PHP가 사진을 미리 풀지 않은 경우의 사진)
        $body = $raw;
        if ($contentType !== '') $headers[] = 'Content-Type: ' . $contentType;
    } elseif (stripos($contentType, 'multipart/form-data') === 0) {
        // PHP가 사진을 미리 풀어 버린 경우: $_POST · $_FILES로 다시 묶어요
        [$body, $boundary] = rebuild_multipart();
        $headers[] = 'Content-Type: multipart/form-data; boundary=' . $boundary;
    } elseif ($contentType !== '') {
        $headers[] = 'Content-Type: ' . $contentType;
        $body = '';
    }
}

// ---- NAS로 보내기 ----
$ch = curl_init(API_BASE . $uri);
$responseHeaders = [];
curl_setopt_array($ch, [
    CURLOPT_CUSTOMREQUEST => $method,
    CURLOPT_HTTPHEADER => $headers,
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_FOLLOWLOCATION => false, // 카카오 로그인 이동(302)은 브라우저가 직접 따라가야 해요
    CURLOPT_CONNECTTIMEOUT => 10,
    CURLOPT_TIMEOUT => TIMEOUT_SECONDS,
    CURLOPT_HEADERFUNCTION => function ($curl, $line) use (&$responseHeaders) {
        $len = strlen($line);
        $parts = explode(':', $line, 2);
        if (count($parts) === 2) $responseHeaders[] = [strtolower(trim($parts[0])), trim($parts[1])];
        return $len;
    },
]);
if ($body !== null) curl_setopt($ch, CURLOPT_POSTFIELDS, $body);

$result = curl_exec($ch);
if ($result === false) {
    $error = curl_error($ch);
    curl_close($ch);
    http_response_code(502);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['message' => '서버에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요']);
    error_log('hankki proxy: ' . $error);
    exit;
}
$status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);

// ---- 돌려주기 ----
http_response_code($status);
$pass = ['content-type', 'set-cookie', 'location', 'cache-control', 'content-disposition', 'etag', 'last-modified'];
foreach ($responseHeaders as [$name, $value]) {
    if (!in_array($name, $pass, true)) continue;
    // 서버가 보내는 이동 주소('/login?error=kakao', '/store/...')에 폴더 이름을 붙여요. 카카오 주소(https://...)는 그대로
    if ($name === 'location' && $folder !== '' && strpos($value, '/') === 0 && strpos($value, '//') !== 0) $value = $folder . $value;
    // Set-Cookie는 여러 개일 수 있어서 덮어쓰지 않아요
    header(ucwords($name, '-') . ': ' . $value, $name !== 'set-cookie');
}
echo $result;

// $_POST · $_FILES를 multipart 내용으로 다시 만들기
//   주의: 같은 이름 파일 여러 장(리뷰 사진 photos 여러 장)은 PHP가 마지막 한 장만 남겨요.
//   그래서 .user.ini(enable_post_data_reading = Off)로 위의 "받은 그대로" 길을 쓰는 게 기본이에요.
function rebuild_multipart(): array {
    $boundary = '----hankki' . bin2hex(random_bytes(8));
    $out = '';
    foreach ($_POST as $name => $value) {
        foreach ((array) $value as $v) {
            $out .= "--$boundary\r\nContent-Disposition: form-data; name=\"$name\"\r\n\r\n$v\r\n";
        }
    }
    foreach ($_FILES as $name => $file) {
        $names = (array) $file['name'];
        $tmps = (array) $file['tmp_name'];
        $types = (array) $file['type'];
        foreach ($tmps as $i => $tmp) {
            if (!is_uploaded_file($tmp)) continue;
            $filename = str_replace('"', '', $names[$i] ?? 'photo');
            $type = $types[$i] ?? 'application/octet-stream';
            $out .= "--$boundary\r\nContent-Disposition: form-data; name=\"$name\"; filename=\"$filename\"\r\nContent-Type: $type\r\n\r\n";
            $out .= file_get_contents($tmp) . "\r\n";
        }
    }
    $out .= "--$boundary--\r\n";
    return [$out, $boundary];
}
