import StateView from "../component/StateView"

// 없는 주소 (예: /abc)
function NotFound() {
    return <StateView type="empty" title="페이지를 찾을 수 없어요" message="주소를 다시 확인해 주세요" action={{ label: "홈으로", to: "/" }} />
}

export default NotFound
