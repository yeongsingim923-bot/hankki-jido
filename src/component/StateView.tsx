import { Link } from "react-router-dom"
import "../css/component/StateView.css"

// 공통 상태 화면 (B 임시 모양: 디자인이 나오면 StateView.css만 바꾸면 돼요)
//   loading : 불러오는 중 (도는 동그라미)
//   empty   : 결과 없음 (안내 + 버튼)
//   error   : 오류 (안내 + "다시 시도")
//   small   : 목록 맨 아래처럼 작은 자리에 쓸 때
type Action = { label: string; onClick?: () => void; to?: string }

type Props =
    | { type: "loading"; message?: string; small?: boolean }
    | { type: "empty"; title: string; message?: string; action?: Action; small?: boolean }
    | { type: "error"; title?: string; message?: string; onRetry?: () => void; action?: Action; small?: boolean }

function StateView(props: Props) {
    const className = `state-view state-${props.type}${props.small ? " is-small" : ""}`

    if (props.type === "loading") {
        return (
            <div className={className} role="status" aria-live="polite">
                <span className="state-spinner" aria-hidden="true" />
                <p className="state-message">{props.message ?? "불러오는 중이에요"}</p>
            </div>
        )
    }

    const title = props.type === "error" ? props.title ?? "불러오지 못했어요" : props.title
    const message = props.type === "error" ? props.message ?? (props.small ? undefined : "잠시 뒤 다시 시도해 주세요") : props.message
    const action: Action | undefined =
        props.type === "error" && props.onRetry ? { label: "다시 시도", onClick: props.onRetry } : props.action

    return (
        <div className={className} role={props.type === "error" ? "alert" : undefined}>
            <strong className="state-title">{title}</strong>
            {message && <p className="state-message">{message}</p>}
            {action && (action.to
                ? <Link to={action.to} className="state-btn">{action.label}</Link>
                : <button type="button" className="state-btn" onClick={action.onClick}>{action.label}</button>)}
        </div>
    )
}

export default StateView
