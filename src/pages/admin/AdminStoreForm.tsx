import { useEffect, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import { findCoords } from "./kakaoGeocode"

const CATEGORIES = ["한식", "중식", "일식", "양식", "분식", "고기", "카페·디저트", "술집"]
const DAYS = ["월", "화", "수", "목", "금", "토", "일"]

// 가게 입력 폼의 값
type StoreForm = {
  name: string
  category: string
  subCategory: string
  address: string
  area: string 
  lat: string
  lng: string
  phone: string
  parkingInfo: string
  waitingInfo: string
  isSoloFriendly: boolean
  hasGroupSeats: boolean
  hasParking: boolean
}

// 영업시간 입력 폼의 값 (공통 시간 + 휴무 요일)
type HoursForm = {
  open: string
  close: string
  breakStart: string
  breakEnd: string
  closedDays: string[]
}

// 메뉴 한 줄 (서버에서 받는 모양)
type Menu = {
  id: number
  name: string
  price: number
  description: string | null
  photo_id: number | null
  is_main: number
}

// 메뉴 입력 폼의 값
type MenuForm = { name: string; price: string; description: string; isMain: boolean }

const EMPTY_STORE: StoreForm = {
  name: "", category: "한식", subCategory: "", address: "", area: "", lat: "", lng: "",
  phone: "", parkingInfo: "", waitingInfo: "",
  isSoloFriendly: false, hasGroupSeats: false, hasParking: false,
}
const EMPTY_HOURS: HoursForm = { open: "", close: "", breakStart: "", breakEnd: "", closedDays: [] }
const EMPTY_MENU: MenuForm = { name: "", price: "", description: "", isMain: false }

export default function AdminStoreForm() {
  const { storeId } = useParams() // /admin/stores/new 이면 없음, /admin/stores/3 이면 "3"
  const isNew = !storeId
  const navigate = useNavigate()

  const [form, setForm] = useState<StoreForm>(EMPTY_STORE)
  const [hours, setHours] = useState<HoursForm>(EMPTY_HOURS)
  const [menus, setMenus] = useState<Menu[]>([])
  const [photoIds, setPhotoIds] = useState<number[]>([]) // 가게 사진 번호 (맨 앞이 대표)
  const [uploading, setUploading] = useState(false)
  const [menuForm, setMenuForm] = useState<MenuForm>(EMPTY_MENU)
  const [editingMenuId, setEditingMenuId] = useState<number | null>(null) // 수정 중인 메뉴 번호
  const [message, setMessage] = useState("")

  // 수정일 때: 기존 가게 정보와 메뉴 불러오기
  async function loadStore() {
    const res = await fetch(`/api/stores/${storeId}`)
    if (!res.ok) {
      setMessage("가게를 찾을 수 없어요")
      return
    }
    const data = await res.json()
    setForm({
      name: data.name,
      category: data.category,
      subCategory: data.sub_category ?? "",
      address: data.address,
      area: data.area ?? "", 
      lat: String(data.lat),
      lng: String(data.lng),
      phone: data.phone ?? "",
      parkingInfo: data.parking_info ?? "",
      waitingInfo: data.waiting_info ?? "",
      isSoloFriendly: Boolean(data.is_solo_friendly),
      hasGroupSeats: Boolean(data.has_group_seats),
      hasParking: Boolean(data.has_parking),
    })
    const h = typeof data.hours === "string" ? JSON.parse(data.hours) : data.hours
    setHours(
      h
        ? {
            open: h.open,
            close: h.close,
            breakStart: h.breakStart ?? "",
            breakEnd: h.breakEnd ?? "",
            closedDays: h.closedDays ?? [],
          }
        : EMPTY_HOURS
    )
    setMenus(data.menus)
    setPhotoIds(data.photoIds)
  }

  useEffect(() => {
    if (!isNew) loadStore()
  }, [storeId])

  // 입력칸 하나가 바뀔 때 폼 값 갱신
  function change<K extends keyof StoreForm>(key: K, value: StoreForm[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  // 휴무 요일 체크 켜기/끄기
  function toggleDay(day: string) {
    setHours((prev) => ({
      ...prev,
      closedDays: prev.closedDays.includes(day)
        ? prev.closedDays.filter((d) => d !== day)
        : [...prev.closedDays, day],
    }))
  }

    // 주소로 좌표 찾기 (카카오 주소 검색)
  async function fillCoords() {
    if (!form.address.trim()) {
      alert("주소를 먼저 입력해 주세요")
      return
    }
    try {
      const result = await findCoords(form.address)
      if (!result) {
        alert("이 주소로 위치를 찾지 못했어요. 주소를 다시 확인해 주세요")
        return
      }
      setForm((prev) => ({ ...prev, lat: result.lat, lng: result.lng }))
      setMessage(`좌표를 채웠어요: ${result.found}`)
    } catch {
      alert("카카오 지도를 불러오지 못했어요 (키 · 도메인 확인)")
    }
  }
  
  // 가게 저장 (등록 또는 수정)
  async function saveStore(e: React.FormEvent) {
    e.preventDefault() // 폼 제출 시 페이지가 새로 고쳐지지 않게
    setMessage("")

    // 영업시간: 여는 시간 · 닫는 시간을 둘 다 비워 두면 "영업시간 없음"(null)으로 보내요
    const hoursBody =
      hours.open || hours.close
        ? {
            open: hours.open,
            close: hours.close,
            breakStart: hours.breakStart || null,
            breakEnd: hours.breakEnd || null,
            closedDays: hours.closedDays,
          }
        : null
    const body = { ...form, lat: Number(form.lat), lng: Number(form.lng), hours: hoursBody }
    const res = await fetch(isNew ? "/api/admin/stores" : `/api/admin/stores/${storeId}`, {
      method: isNew ? "POST" : "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    const data = await res.json()

    if (!res.ok) {
      setMessage(data.message ?? "저장하지 못했어요") // 서버가 보낸 400 메시지 표시
      return
    }
    if (isNew) {
      // 새로 등록하면 수정 화면으로 이동 → 이어서 메뉴를 추가할 수 있음
      navigate(`/admin/stores/${data.id}`, { replace: true })
      setMessage("등록했어요. 이제 메뉴를 추가해 주세요.")
    } else {
      setMessage("저장했어요")
    }
  }

    // 가게 사진 올리기 (여러 장 한 번에, 최대 10장)
  async function uploadPhotos(files: FileList) {
    const body = new FormData()
    Array.from(files).forEach((file) => body.append("photos", file))
    setUploading(true)
    const res = await fetch(`/api/admin/stores/${storeId}/photos`, { method: "POST", body })
    setUploading(false)
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      alert(data.message ?? "사진을 올리지 못했어요")
      return
    }
    loadStore() // 사진 목록 새로 불러오기
  }

  // 대표 사진으로 지정 (맨 앞으로)
  async function makeMainPhoto(photoId: number) {
    const res = await fetch(`/api/admin/stores/${storeId}/photos/${photoId}/main`, { method: "PUT" })
    if (!res.ok) {
      alert("대표 사진을 바꾸지 못했어요")
      return
    }
    loadStore()
  }

  // 사진 삭제
  async function removePhoto(photoId: number) {
    if (!confirm("이 사진을 삭제할까요?")) return
    const res = await fetch(`/api/admin/stores/${storeId}/photos/${photoId}`, { method: "DELETE" })
    if (!res.ok) {
      alert("사진을 삭제하지 못했어요")
      return
    }
    loadStore()
  }

  // 메뉴 사진 올리기 · 바꾸기 (1장)
  async function uploadMenuPhoto(menuId: number, file: File) {
    const body = new FormData()
    body.append("photo", file)
    const res = await fetch(`/api/admin/menus/${menuId}/photo`, { method: "PUT", body })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      alert(data.message ?? "메뉴 사진을 올리지 못했어요")
      return
    }
    loadStore()
  }

  // 메뉴 사진 지우기
  async function removeMenuPhoto(menuId: number) {
    if (!confirm("메뉴 사진을 삭제할까요?")) return
    const res = await fetch(`/api/admin/menus/${menuId}/photo`, { method: "DELETE" })
    if (!res.ok) {
      alert("메뉴 사진을 삭제하지 못했어요")
      return
    }
    loadStore()
  }

  // 메뉴 추가 또는 수정
  async function saveMenu() {
    const body = { ...menuForm, price: Number(menuForm.price) }
    const res = await fetch(
      editingMenuId ? `/api/admin/menus/${editingMenuId}` : `/api/admin/stores/${storeId}/menus`,
      {
        method: editingMenuId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    )
    if (!res.ok) {
      const data = await res.json()
      alert(data.message ?? "메뉴를 저장하지 못했어요")
      return
    }
    setMenuForm(EMPTY_MENU)
    setEditingMenuId(null)
    loadStore() // 메뉴 목록 새로 불러오기
  }

  // 메뉴 수정 시작: 아래 입력칸에 기존 값 채우기
  function startEditMenu(menu: Menu) {
    setEditingMenuId(menu.id)
    setMenuForm({
      name: menu.name,
      price: String(menu.price),
      description: menu.description ?? "",
      isMain: Boolean(menu.is_main),
    })
  }

  async function removeMenu(menu: Menu) {
    if (!confirm(`'${menu.name}' 메뉴를 삭제할까요?`)) return
    const res = await fetch(`/api/admin/menus/${menu.id}`, { method: "DELETE" })
    if (!res.ok) {
      alert("삭제하지 못했어요")
      return
    }
    loadStore()
  }

  const row = { display: "flex", gap: 8, alignItems: "center", marginBottom: 8 } as const

  return (
    <div style={{ maxWidth: 720, margin: "40px auto", padding: "0 16px" }}>
      <Link to="/admin">← 목록으로</Link>
      <h1>{isNew ? "관리자 · 가게 등록" : `관리자 · 가게 수정 (${storeId}번)`}</h1>

      {message && <p style={{ color: "#C20000" }}>{message}</p>}

      {/* 가게 정보 */}
      <form onSubmit={saveStore}>
        <div style={row}>
          <label>이름 *</label>
          <input value={form.name} onChange={(e) => change("name", e.target.value)} />
        </div>
        <div style={row}>
          <label>카테고리 *</label>
          <select value={form.category} onChange={(e) => change("category", e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label>세부</label>
          <input
            value={form.subCategory}
            placeholder="예: 국밥"
            onChange={(e) => change("subCategory", e.target.value)}
          />
        </div>
        <div style={row}>
          <label>주소 *</label>
          <input
            value={form.address}
            style={{ flex: 1 }}
            onChange={(e) => change("address", e.target.value)}
          />
          <button type="button" onClick={fillCoords}>좌표 찾기</button>
        </div>
         <div style={row}>
          {/* 지역(동네): 랭킹을 "지역 · 카테고리"별로 매길 때 써요 */}
          <label>지역</label>
          <input
            value={form.area}
            placeholder="예: 동성로"
            onChange={(e) => change("area", e.target.value)}
          />
        </div>
        <div style={row}>
          {/* 임시: 좌표를 직접 입력. 나중에 카카오 주소 검색으로 자동 입력 예정 */}
          <label>위도(lat) *</label>
          <input value={form.lat} placeholder="35.8693" onChange={(e) => change("lat", e.target.value)} />
          <label>경도(lng) *</label>
          <input value={form.lng} placeholder="128.5958" onChange={(e) => change("lng", e.target.value)} />
        </div>
        <div style={row}>
          <label>전화</label>
          <input value={form.phone} onChange={(e) => change("phone", e.target.value)} />
        </div>
        <div style={row}>
          <label>주차 안내</label>
          <input
            value={form.parkingInfo}
            placeholder="예: 가게 앞 3대"
            onChange={(e) => change("parkingInfo", e.target.value)}
          />
          <label>웨이팅 안내</label>
          <input
            value={form.waitingInfo}
            placeholder="예: 점심 평균 10분"
            onChange={(e) => change("waitingInfo", e.target.value)}
          />
        </div>
        {/* 영업시간: 공통 시간 + 휴무 요일. 닫는 시간이 더 이르면 다음 날 새벽에 닫는 것으로 봐요 */}
        <div style={row}>
          <label>영업시간</label>
          <input
            type="time"
            value={hours.open}
            onChange={(e) => setHours({ ...hours, open: e.target.value })}
          />
          ~
          <input
            type="time"
            value={hours.close}
            onChange={(e) => setHours({ ...hours, close: e.target.value })}
          />
          <label>브레이크</label>
          <input
            type="time"
            value={hours.breakStart}
            onChange={(e) => setHours({ ...hours, breakStart: e.target.value })}
          />
          ~
          <input
            type="time"
            value={hours.breakEnd}
            onChange={(e) => setHours({ ...hours, breakEnd: e.target.value })}
          />
        </div>
        <div style={row}>
          <label>휴무</label>
          {DAYS.map((day) => (
            <label key={day}>
              <input
                type="checkbox"
                checked={hours.closedDays.includes(day)}
                onChange={() => toggleDay(day)}
              />{" "}
              {day}
            </label>
          ))}
        </div>
        <div style={row}>
          <label>
            <input
              type="checkbox"
              checked={form.isSoloFriendly}
              onChange={(e) => change("isSoloFriendly", e.target.checked)}
            />{" "}
            혼밥
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.hasGroupSeats}
              onChange={(e) => change("hasGroupSeats", e.target.checked)}
            />{" "}
            단체석
          </label>
          <label>
            <input
              type="checkbox"
              checked={form.hasParking}
              onChange={(e) => change("hasParking", e.target.checked)}
            />{" "}
            주차 가능
          </label>
        </div>
        <button type="submit">{isNew ? "가게 등록" : "가게 정보 저장"}</button>
      </form>
      
      {/* 가게 사진: 가게를 먼저 등록해야 올릴 수 있음 */}
      {!isNew && (
        <section style={{ marginTop: 40 }}>
          <h2>가게 사진</h2>
          <p>맨 앞 사진이 대표 사진이에요. 올리면 긴 변 1280px로 줄여서 저장돼요.</p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {photoIds.map((photoId, index) => (
              <div key={photoId} style={{ width: 140 }}>
                <img
                  src={`/api/photos/${photoId}`}
                  alt=""
                  style={{ width: 140, height: 100, objectFit: "cover" }}
                />
                <div>
                  {index === 0 ? "⭐ 대표" : <button onClick={() => makeMainPhoto(photoId)}>대표로</button>}{" "}
                  <button onClick={() => removePhoto(photoId)}>삭제</button>
                </div>
              </div>
            ))}
          </div>
          {photoIds.length === 0 && <p>등록된 사진이 없어요.</p>}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={uploading}
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) uploadPhotos(e.target.files)
              e.target.value = "" // 같은 파일을 다시 고를 수 있게 비워요
            }}
          />
          {uploading && <span> 올리는 중...</span>}
        </section>
      )}

      {/* 메뉴: 가게를 먼저 등록해야 추가할 수 있음 */}
      {!isNew && (
        <section style={{ marginTop: 40 }}>
          <h2>메뉴</h2>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {menus.map((menu) => (
                <tr key={menu.id} style={{ borderBottom: "1px solid #eee" }}>
                  <td>
                    {/* 메뉴 사진: 있으면 작게 보여 주고, 파일을 고르면 바로 올라가요 */}
                    {menu.photo_id ? (
                      <img
                        src={`/api/photos/${menu.photo_id}`}
                        alt=""
                        style={{ width: 60, height: 45, objectFit: "cover", display: "block" }}
                      />
                    ) : (
                      <span style={{ fontSize: 12, color: "#999" }}>사진 없음</span>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ width: 90, fontSize: 11 }}
                      onChange={(e) => {
                        const file = e.target.files?.[0]
                        if (file) uploadMenuPhoto(menu.id, file)
                        e.target.value = ""
                      }}
                    />
                    {menu.photo_id && <button onClick={() => removeMenuPhoto(menu.id)}>사진 삭제</button>}
                  </td>
                                    <td>{menu.is_main ? "⭐ " : ""}{menu.name}</td>
                  <td>{menu.price.toLocaleString()}원</td>
                  <td>{menu.description}</td>
                  <td>
                    <button onClick={() => startEditMenu(menu)}>수정</button>{" "}
                    <button onClick={() => removeMenu(menu)}>삭제</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {menus.length === 0 && <p>등록된 메뉴가 없어요.</p>}

          <div style={{ ...row, marginTop: 16 }}>
            <input
              value={menuForm.name}
              placeholder="메뉴 이름"
              onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
            />
            <input
              value={menuForm.price}
              placeholder="가격"
              style={{ width: 90 }}
              onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
            />
            <input
              value={menuForm.description}
              placeholder="설명 (예: 2인 기준)"
              onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
            />
            <label>
              <input
                type="checkbox"
                checked={menuForm.isMain}
                onChange={(e) => setMenuForm({ ...menuForm, isMain: e.target.checked })}
              />{" "}
              대표
            </label>
            <button onClick={saveMenu}>{editingMenuId ? "메뉴 수정" : "메뉴 추가"}</button>
            {editingMenuId && (
              <button
                onClick={() => {
                  setEditingMenuId(null)
                  setMenuForm(EMPTY_MENU)
                }}
              >
                취소
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  )
}