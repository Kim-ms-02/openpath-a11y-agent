import { dk } from "@/lib/lab/catalog";
import { getStore, isIssueOn } from "@/lib/lab/state";

export const metadata = { title: "회원가입" };

export default async function LabSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const hasError = error !== undefined;
  // issue 8: one CSS rule on the group reverses the visual order; DOM and Tab order stay the same
  const groupClass = isIssueOn(getStore(), 8) ? "lab-fieldset lab-fieldset-reversed" : "lab-fieldset";
  return (
    <>
      <h1 {...dk("signup.title")}>회원가입</h1>
      {hasError && (
        <p id="lab-signup-error" className="lab-error" role="alert" {...dk("signup.error")}>
          이름, 이메일, 비밀번호를 모두 입력해 주세요.
        </p>
      )}
      <form method="post" action="/lab/signup/submit" noValidate {...dk("signup.form")}>
        <fieldset className={groupClass} {...dk("signup.group")}>
          <legend>가입 정보 (모두 필수)</legend>
          <div className="lab-field">
            <label htmlFor="lab-name">이름</label>
            <input
              id="lab-name"
              name="name"
              type="text"
              autoComplete="off"
              aria-required="true"
              aria-describedby={hasError ? "lab-signup-error" : undefined}
              {...dk("signup.name")}
            />
          </div>
          <div className="lab-field">
            <label htmlFor="lab-email">이메일</label>
            <input
              id="lab-email"
              name="email"
              type="email"
              autoComplete="off"
              aria-required="true"
              aria-describedby={hasError ? "lab-signup-error" : undefined}
              {...dk("signup.email")}
            />
          </div>
          <div className="lab-field">
            <label htmlFor="lab-password">비밀번호</label>
            <input
              id="lab-password"
              name="password"
              type="password"
              autoComplete="off"
              aria-required="true"
              aria-describedby={hasError ? "lab-signup-error" : undefined}
              {...dk("signup.password")}
            />
          </div>
        </fieldset>
        <button type="submit" className="lab-button" {...dk("signup.submit")}>
          가입하기
        </button>
      </form>
    </>
  );
}
