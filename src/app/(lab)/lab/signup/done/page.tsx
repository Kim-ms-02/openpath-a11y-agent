import { dk } from "@/lib/lab/catalog";
import { getStore, recordSignupDoneVisit } from "@/lib/lab/state";

export const metadata = { title: "가입 완료" };

export default function LabSignupDonePage() {
  // Task 3 success condition (part 1): arriving here is recorded on the server.
  recordSignupDoneVisit(getStore());
  return (
    <>
      <h1 {...dk("done.title")}>가입이 완료되었습니다</h1>
      <p {...dk("done.text")}>시험용 가상 사이트라 실제 계정은 만들어지지 않습니다.</p>
      <p>
        <a href="/lab" {...dk("done.home")}>
          첫 화면으로 가기
        </a>
      </p>
    </>
  );
}
