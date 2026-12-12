// 시연용 데이터 넣기 · 지우기 (포항시 남구 상대동, 가게 16곳)
//   넣기:  server 폴더에서 npx tsx scripts/seedDemo.ts
//   지우기: npx tsx scripts/seedDemo.ts --remove   (배포 전에 꼭!)
//
//   - 메뉴: 상권정보 API에 메뉴가 없어서 지어낸 메뉴예요. 이름이 모두 "(예시)_"로 시작해요
//   - 리뷰: 시연용 회원 9명(닉네임이 "예시"로 시작, social_id가 demo-1 ~ demo-9)이 썼어요
//           + 보리 계정(BORI_ID)으로 2개 (내 리뷰 화면 시연용)
//   - 넣은 뒤 상대동 평균 별점 · 랭킹을 바로 계산해요 (원래는 매주 월요일)
import "dotenv/config";
import type { ResultSetHeader, RowDataPacket } from "mysql2";
import { db } from "../src/db";
import { ensureStats, saveRegion } from "../src/utils/storeStats";

const AREA = "47111525"; // 경북 포항시 남구 상대동
const BORI_ID = 5;
const MENU_PREFIX = "(예시)_";

const DEMO_MEMBERS = [
  "예시맛집러", "예시점심헌터", "예시야식왕", "예시디저트덕후", "예시국물파",
  "예시혼밥러", "예시동네주민", "예시먹깨비", "예시소주한잔",
];

type Seed = {
  id: string;
  name: string; // 확인용 (DB에는 안 넣어요)
  menus: [string, number][]; // 앞의 2개가 대표 메뉴
  reviews: [number, string][]; // [별점, 내용]
  bori?: [number, string]; // 보리 계정 리뷰
};

const STORES: Seed[] = [
  {
    id: "MA0101202211A0057161", name: "77청춘짬뽕",
    menus: [["짬뽕", 9000], ["차돌짬뽕", 11000], ["짜장면", 7000], ["탕수육(소)", 16000]],
    reviews: [
      [5, "국물이 진하고 불맛이 확 나요. 점심시간엔 조금 기다려야 해요."],
      [5, "차돌짬뽕 차돌 양이 넉넉해요. 해장으로 딱이에요."],
      [5, "면이 쫄깃하고 국물이 끝까지 뜨거워요."],
      [5, "탕수육 소스가 새콤달콤해서 짬뽕이랑 잘 어울려요."],
      [5, "동네 중국집 중에 짬뽕은 여기가 제일 나아요."],
      [4, "맛은 좋은데 매운 걸 못 먹으면 조금 셀 수 있어요."],
      [4, "짜장면도 무난해요. 다음엔 짬뽕 먹어 볼게요."],
      [4, "가격 대비 양이 많아요. 혼밥하기도 편해요."],
      [4, "탕수육이 바삭하게 나와요. 포장도 깔끔해요."],
    ],
    bori: [5, "짬뽕 국물이 정말 진해요. 차돌짬뽕 강추합니다!"],
  },
  {
    id: "MA010120220805219454", name: "허가네양갈비양꼬치",
    menus: [["양꼬치(10개)", 16000], ["양갈비(1인)", 28000], ["꿔바로우", 15000]],
    reviews: [
      [5, "양꼬치 잡내가 하나도 없어요. 자동으로 돌아가서 굽기 편해요."],
      [5, "양갈비가 부드럽고 육즙이 많아요. 특별한 날 오기 좋아요."],
      [5, "꿔바로우가 쫀득하고 소스가 맛있어요."],
      [5, "친구들이랑 오기 좋아요. 양꼬치에 맥주 조합 최고예요."],
      [5, "고기 질이 좋아요. 쯔란 찍어 먹으면 계속 들어가요."],
      [5, "단체로 와도 자리가 넉넉했어요."],
      [4, "맛있는데 주말 저녁엔 사람이 많아요."],
      [4, "양갈비는 조금 비싸지만 그만한 맛이에요."],
      [4, "연기가 조금 있어서 옷에 냄새가 배요. 맛은 좋아요."],
    ],
  },
  {
    id: "MA010120220808449189", name: "광스시",
    menus: [["모둠초밥(12p)", 15000], ["연어초밥(10p)", 16000], ["특선초밥", 22000], ["우동", 7000]],
    reviews: [
      [5, "연어가 두툼하고 신선해요. 연어초밥 추천해요."],
      [5, "밥 양이 적당해서 회 맛이 잘 느껴져요."],
      [5, "특선초밥 구성이 알차요. 가족 외식으로 좋았어요."],
      [5, "우동 국물이 깔끔해서 초밥이랑 같이 먹기 좋아요."],
      [4, "모둠초밥 가성비 좋아요. 점심으로 자주 와요."],
      [4, "깔끔하고 조용해서 혼자 먹기도 편해요."],
      [4, "맛있는데 피크 시간엔 조금 기다렸어요."],
      [4, "와사비가 따로 나와서 좋아요."],
      [4, "초밥 종류가 다양해서 고르는 재미가 있어요."],
    ],
  },
  {
    id: "MA0101202210A0049608", name: "1992덮밥&짜글이",
    menus: [["돼지짜글이", 9000], ["제육덮밥", 8500], ["참치김치덮밥", 8000], ["계란말이", 5000]],
    reviews: [
      [5, "짜글이 국물에 밥 비벼 먹으면 끝이에요. 밥도둑이에요."],
      [5, "제육덮밥 양념이 달지 않고 불향이 나요."],
      [5, "혼밥하기 좋고 회전이 빨라요."],
      [5, "계란말이 꼭 시키세요. 촉촉하고 두꺼워요."],
      [4, "참치김치덮밥 무난하게 맛있어요."],
      [4, "점심시간엔 줄이 있는데 금방 빠져요."],
      [4, "짜글이가 조금 짜게 느껴졌지만 맛있어요."],
      [4, "가격이 착해서 자주 와요."],
    ],
  },
  {
    id: "MA010120220810436521", name: "오스피셔스디저트",
    menus: [["아메리카노", 4000], ["딸기 케이크", 7500], ["바닐라 라떼", 5000], ["마들렌", 3000]],
    reviews: [
      [5, "딸기 케이크 생크림이 가볍고 딸기가 듬뿍이에요."],
      [5, "인테리어가 예뻐서 사진 찍기 좋아요."],
      [5, "마들렌이 버터 향이 진해요. 포장해 갔어요."],
      [4, "바닐라 라떼가 너무 달지 않아서 좋았어요."],
      [4, "자리가 편해서 오래 이야기하기 좋아요."],
      [4, "아메리카노 산미가 적당해요."],
      [4, "디저트 종류가 매번 조금씩 바뀌어요."],
      [3, "맛은 괜찮은데 주말엔 자리가 부족해요."],
    ],
  },
  {
    id: "MA0101202602A0014035", name: "포항서서먹는갈비집",
    menus: [["돼지갈비(1인)", 15000], ["생삼겹살(1인)", 14000], ["된장찌개", 3000], ["공기밥", 1000]],
    reviews: [
      [5, "서서 먹는 분위기가 재밌어요. 돼지갈비 양념이 딱 좋아요."],
      [5, "고기를 직접 구워 줘서 편해요."],
      [4, "된장찌개가 3천 원인데 건더기가 많아요."],
      [4, "생삼겹살 두툼해요. 퇴근길에 한잔하기 좋아요."],
      [4, "회전이 빨라서 오래 기다리지 않았어요."],
      [4, "가격이 착해요. 2명이서 배부르게 먹었어요."],
      [4, "갈비가 살짝 달아요. 단 거 좋아하면 추천해요."],
      [3, "서서 먹는 게 처음엔 조금 불편했어요."],
    ],
  },
  {
    id: "MA0101202504A0037815", name: "골목집분식",
    menus: [["떡볶이", 5000], ["김밥", 3500], ["순대", 5000], ["튀김(5개)", 5000]],
    reviews: [
      [5, "떡볶이 양념이 달지 않아서 좋았어요. 튀김은 바로 튀겨 줘서 바삭해요."],
      [5, "옛날 분식집 맛이에요. 학교 앞 생각나요."],
      [5, "김밥이 속이 꽉 차 있어요."],
      [4, "순대가 부드러워요. 떡볶이 국물에 찍어 먹으면 최고."],
      [4, "포장하는 사람이 많아요. 저도 포장했어요."],
      [4, "가격이 착하고 양이 많아요."],
    ],
    bori: [4, "떡볶이랑 튀김 조합 좋아요. 다음엔 순대도 먹어 볼게요."],
  },
  {
    id: "MA010120220806526350", name: "마산아구찜",
    menus: [["아구찜(중)", 45000], ["아구탕", 12000], ["해물찜(중)", 50000]],
    reviews: [
      [5, "아구살이 통통하고 콩나물이 아삭해요. 매콤해서 좋아요."],
      [4, "아구탕 국물이 시원해요. 해장으로 좋아요."],
      [4, "가족 모임으로 왔는데 양이 넉넉했어요."],
      [4, "해물찜에 해물이 많이 들어 있어요."],
      [4, "볶음밥까지 먹으면 배가 터져요."],
      [4, "맵기는 중간 정도예요."],
      [3, "맛은 좋은데 가격이 조금 있어요."],
    ],
  },
  {
    id: "MA010120220803851633", name: "도리도리닭도리탕",
    menus: [["닭도리탕(중)", 32000], ["닭도리탕(대)", 42000], ["볶음밥", 3000]],
    reviews: [
      [5, "국물이 칼칼하고 감자가 포슬포슬해요."],
      [5, "마지막 볶음밥이 진짜 맛있어요. 꼭 드세요."],
      [4, "중 사이즈 2명이서 충분해요."],
      [4, "닭이 부드럽고 양념이 잘 배어 있어요."],
      [4, "비 오는 날 생각나는 맛이에요."],
      [4, "조리 시간이 조금 걸려서 미리 주문하면 좋아요."],
    ],
  },
  {
    id: "MA010120220809164482", name: "여기는조개맛집",
    menus: [["조개구이(중)", 45000], ["조개찜(중)", 45000], ["해물라면", 6000]],
    reviews: [
      [5, "조개가 싱싱하고 종류가 다양해요. 치즈 올려 구워 먹으면 최고예요."],
      [4, "조개찜 국물이 시원해서 소주가 술술 들어가요."],
      [4, "해물라면으로 마무리하면 딱 좋아요."],
      [4, "직원분이 구워 줘서 편했어요."],
      [4, "바닷가 온 기분 나요."],
      [3, "맛은 좋은데 가격이 조금 비싸요."],
    ],
  },
  {
    id: "MA010120220812408861", name: "명인참치",
    menus: [["참치회(1인)", 35000], ["참치 특(1인)", 45000], ["참치김밥", 6000]],
    reviews: [
      [5, "참치가 입에서 녹아요. 부위별로 설명해 줘서 좋아요."],
      [5, "특 메뉴는 뱃살이 많이 나와요. 특별한 날 추천해요."],
      [5, "리필이 돼서 배부르게 먹었어요."],
      [4, "조용해서 대화하기 좋아요."],
      [4, "참치김밥도 따로 포장돼요. 별미예요."],
      [4, "가격은 있지만 만족스러워요."],
    ],
  },
  {
    id: "MA0101202211A0098511", name: "탕화쿵푸마라탕상도점",
    menus: [["마라탕", 10000], ["마라샹궈", 18000], ["꿔바로우", 13000]],
    reviews: [
      [5, "마라탕 국물이 진하고 재료가 신선해요."],
      [4, "꿔바로우가 바삭하고 쫀득해요."],
      [4, "마라샹궈 맵기 1단계도 꽤 매워요."],
      [3, "재료 고르는 재미는 있는데 맵기 조절이 아쉬웠어요."],
      [3, "점심엔 사람이 많아서 조금 기다렸어요."],
    ],
  },
  {
    id: "MA010120220810365173", name: "에뽀끄",
    menus: [["마르게리타 피자", 17000], ["페퍼로니 피자", 19000], ["토마토 파스타", 14000]],
    reviews: [
      [5, "화덕 향이 나는 마르게리타가 맛있어요. 도우가 쫄깃해요."],
      [5, "페퍼로니가 듬뿍이에요. 맥주랑 잘 어울려요."],
      [4, "토마토 파스타 소스가 새콤해요."],
      [4, "분위기가 아늑해서 데이트하기 좋아요."],
      [3, "맛은 좋은데 음식이 조금 늦게 나왔어요."],
    ],
  },
  {
    id: "MA0101202409A0180915", name: "얌샘김밥 포항세명기독병원점",
    menus: [["얌샘김밥", 4000], ["참치김밥", 5000], ["라볶이", 6500], ["돈까스", 9000]],
    reviews: [
      [4, "빨리 나와서 바쁠 때 먹기 좋아요."],
      [4, "참치김밥 마요네즈가 적당해요."],
      [4, "라볶이 무난하게 맛있어요."],
      [3, "돈까스는 평범했어요. 김밥이 더 나아요."],
    ],
  },
  {
    id: "MA010120220805249974", name: "카페봄봄",
    menus: [["아메리카노", 2000], ["카페라떼", 3000], ["딸기 스무디", 4000]],
    reviews: [
      [5, "아메리카노 2천 원에 이 맛이면 최고예요."],
      [4, "출근길에 테이크아웃하기 좋아요."],
      [4, "딸기 스무디가 진해요."],
      [3, "앉을 자리가 많지 않아요."],
    ],
  },
  {
    id: "MA010120220812105557", name: "타이지엔 포항점",
    menus: [["고르곤졸라 피자", 16000], ["콤비네이션 피자", 18000], ["감자튀김", 6000]],
    reviews: [
      [4, "고르곤졸라 피자를 꿀에 찍어 먹으니 맛있어요."],
      [4, "콤비네이션 피자 토핑이 넉넉해요."],
      [3, "무난해요. 감자튀김은 조금 눅눅했어요."],
    ],
  },
];

// 최근 3개월 안의 날짜 (가게 · 순서마다 다르게, 다시 넣어도 같은 날짜)
function daysAgo(storeNo: number, reviewNo: number) {
  return ((storeNo * 17 + reviewNo * 9) % 85) + 1;
}

async function demoMemberIds(): Promise<number[]> {
  const [rows] = await db.query<RowDataPacket[]>(
    "SELECT id FROM members WHERE social_type = 'kakao' AND social_id LIKE 'demo-%' ORDER BY id"
  );
  return rows.map((r) => Number(r.id));
}

// 리뷰 수를 실제 리뷰로 다시 맞추기
async function syncReviewCounts() {
  await db.query(
    `UPDATE store_stats s
        SET review_count = (SELECT COUNT(*) FROM reviews r WHERE r.store_id = s.store_id)
      WHERE s.store_id IN (?)`,
    [STORES.map((s) => s.id)]
  );
}

async function remove() {
  const ids = await demoMemberIds();
  if (ids.length) await db.query("DELETE FROM members WHERE id IN (?)", [ids]); // 리뷰도 같이 지워져요
  const [bori] = await db.query<ResultSetHeader>(
    "DELETE FROM reviews WHERE member_id = ? AND store_id IN (?) AND content IN (?)",
    [BORI_ID, STORES.map((s) => s.id), STORES.filter((s) => s.bori).map((s) => s.bori![1])]
  );
  const [menus] = await db.query<ResultSetHeader>("DELETE FROM menus WHERE name LIKE ?", [`${MENU_PREFIX.replace("_", "\\_")}%`]);
  await syncReviewCounts();
  await saveRegion(AREA);
  console.log(`지웠어요: 시연용 회원 ${ids.length}명(리뷰 포함), 보리 리뷰 ${bori.affectedRows}개, 예시 메뉴 ${menus.affectedRows}개`);
}

async function seed() {
  if ((await demoMemberIds()).length) {
    console.log("이미 시연용 데이터가 있어요. 다시 넣으려면 먼저 --remove 하세요");
    return;
  }

  // 시연용 회원
  const memberIds: number[] = [];
  for (const [i, nickname] of DEMO_MEMBERS.entries()) {
    const [r] = await db.query<ResultSetHeader>(
      "INSERT INTO members (social_type, social_id, nickname, default_adong_cd) VALUES ('kakao', ?, ?, ?)",
      [`demo-${i + 1}`, nickname, AREA]
    );
    memberIds.push(r.insertId);
  }

  let menuCount = 0;
  let reviewCount = 0;
  for (const [storeNo, store] of STORES.entries()) {
    const found = await ensureStats(store.id); // 가게 줄 만들기 (지역 · 카테고리는 상권정보에서)
    if (!found) throw new Error(`가게를 찾을 수 없어요: ${store.name} (${store.id})`);

    for (const [i, [name, price]] of store.menus.entries()) {
      await db.query("INSERT INTO menus (store_id, name, price, is_main, sort_order) VALUES (?, ?, ?, ?, ?)", [
        store.id, `${MENU_PREFIX}${name}`, price, i < 2 ? 1 : 0, i,
      ]);
      menuCount++;
    }

    const list: [number, number, string][] = store.reviews.map(([rating, content], i) => [
      memberIds[(storeNo + i) % memberIds.length], rating, content,
    ]);
    if (store.bori) list.push([BORI_ID, ...store.bori]);
    for (const [i, [memberId, rating, content]] of list.entries()) {
      await db.query(
        "INSERT INTO reviews (member_id, store_id, rating, content, created_at) VALUES (?, ?, ?, ?, NOW() - INTERVAL ? DAY - INTERVAL ? MINUTE)",
        [memberId, store.id, rating, content, daysAgo(storeNo, i), (storeNo * 37 + i * 53) % 600]
      );
      reviewCount++;
    }
  }

  await syncReviewCounts();
  await saveRegion(AREA); // 상대동 평균 별점 · 랭킹 바로 계산
  console.log(`넣었어요: 시연용 회원 ${memberIds.length}명, 메뉴 ${menuCount}개, 리뷰 ${reviewCount}개 (가게 ${STORES.length}곳)`);
}

(process.argv.includes("--remove") ? remove() : seed())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
