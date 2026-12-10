import { useNavigate } from "react-router-dom"
import "../../css/pages/mypages/MyEdit.css"
import { useState } from "react"
import { user } from "../../data/Dummy"


function MyEdit() {

    const navigate = useNavigate()

    // 닉네임 입력값 (글자 수 세기용)
    const [nickname, setNickname] = useState(user.nickname)

    return(
        <div className="my-edit">
            <h2>회원 정보 수정</h2>

            <form className="my-edit-form">
                {/* 프로필 사진 */}
                <div className="my-edit-field">
                    <span className="my-edit-label">프로필 사진</span>

                    <div className="my-edit-profile">
                        <img src={user.profile} alt="" />

                        <label className="my-edit-photo-btn">
                            사진 변경
                            <input type="file" accept="image/*" hidden />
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
                <button type="button">로그아웃</button>
                <span>·</span>
                <button type="button">회원탈퇴</button>
            </div>
        </div>
    )
}

export default MyEdit