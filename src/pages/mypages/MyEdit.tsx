import { useNavigate, useOutletContext } from "react-router-dom"
import "../../css/pages/mypages/MyEdit.css"
import { useState } from "react"
import { changeNickname, changeProfilePhoto, logout, withdraw, type MyPageContext } from "../../api/mypage"


function MyEdit() {

    const navigate = useNavigate()

    // 회원 정보는 마이페이지 왼쪽(MyPageLayout)에서 불러온 값을 같이 써요
    const { user, reloadSummary } = useOutletContext<MyPageContext>()

    // 닉네임 입력값 (글자 수 세기용)
    const [nickname, setNickname] = useState(user.nickname)

    // 사진을 고르면 바로 올려요
    async function onPhoto(file: File) {
        const error = await changeProfilePhoto(file)
        if (error) {
            alert(error)
            return
        }
        reloadSummary() // 왼쪽 프로필 · 이 화면 사진 다시
    }

    // 저장하기: 닉네임 저장
    async function save(e: React.FormEvent) {
        e.preventDefault() // 폼 제출 시 페이지가 새로 고쳐지지 않게
        const error = await changeNickname(nickname.trim())
        if (error) {
            alert(error) // 임시: 안내 문구 디자인 붙이기 전까지
            return
        }
        reloadSummary()
        alert("저장했어요") // 임시
    }

    async function onLogout() {
        if (!(await logout())) return
        navigate("/")
    }

    async function onWithdraw() {
        if (!confirm("탈퇴하면 찜 · 리뷰가 모두 지워져요. 탈퇴할까요?")) return // 임시: 확인 팝업 디자인 붙이기 전까지
        if (!(await withdraw())) {
            alert("탈퇴하지 못했어요")
            return
        }
        navigate("/")
    }
    return(
        <div className="my-edit">
            <h2>회원 정보 수정</h2>

            <form className="my-edit-form" onSubmit={save}>
                {/* 프로필 사진 */}
                <div className="my-edit-field">
                    <span className="my-edit-label">프로필 사진</span>

                    <div className="my-edit-profile">
                        <img src={user.profile} alt="" />

                        <label className="my-edit-photo-btn">
                            사진 변경
                            <input
                                type="file"
                                accept="image/*"
                                hidden
                                onChange={(e) => {
                                    const file = e.target.files?.[0]
                                    if (file) onPhoto(file)
                                    e.target.value = "" // 같은 파일을 다시 고를 수 있게
                                }}
                            />
                        </label>
                    </div>
                </div>

                {/* 닉네임 */}
                <div className="my-edit-field">
                    <label htmlFor="nickname" className="my-edit-label">닉네임</label>

                    <div className="my-edit-input">
                        <input
                            id="nickname"
                            type="text"
                            value={nickname}
                            maxLength={10}
                            onChange={(e) => setNickname(e.target.value)}
                        />
                        <span>{nickname.length} / 10</span>
                    </div>

                    <p className="my-edit-hint">한글, 영문, 숫자 2~10자</p>
                </div>

                {/* 연결된 계정 */}
                <div className="my-edit-field">
                    <span className="my-edit-label">연결된 계정</span>

                    <div className="my-edit-account">
                        <img src="/icon/kakaoIcon.png" alt="" />
                        <b>{user.provider}</b>
                        <span>{user.email}</span>
                    </div>
                </div>

                {/* 버튼 */}
                <div className="my-edit-btns">
                    <button type="button" className="my-edit-cancel" onClick={() => navigate(-1)}>취소</button>
                    <button type="submit" className="my-edit-save">저장하기</button>
                </div>
            </form>

            {/* 로그아웃, 탈퇴: 누르면 확인 팝업 */}
            <div className="my-edit-links">
                <button type="button" onClick={onLogout}>로그아웃</button>
                <span>·</span>
                <button type="button" onClick={onWithdraw}>회원탈퇴</button>
            </div>
        </div>
    )
}

export default MyEdit