import { dk } from "@/lib/lab/catalog";
import { getStore, recordCheckoutVisit } from "@/lib/lab/state";

export const metadata = { title: "결제 안내" };

export default function LabCheckoutPage() {
  // Task 2 success condition: arriving here is recorded on the server.
  recordCheckoutVisit(getStore());
  return (
    <>
      <h1 {...dk("checkout.title")}>결제 안내</h1>
      <p {...dk("checkout.text")}>시험용 가상 사이트이므로 실제 결제는 하지 않습니다.</p>
      <p>
        <a href="/lab" {...dk("checkout.home")}>
          첫 화면으로 가기
        </a>
      </p>
    </>
  );
}
