import { dk } from "@/lib/lab/catalog";
import { getStore, isIssueOn } from "@/lib/lab/state";

export const metadata = { title: "상품 검색" };

export default function LabSearchPage() {
  const noLabel = isIssueOn(getStore(), 2); // issue 2: the visible text is not tied to the input
  return (
    <>
      <h1 {...dk("search.title")}>상품 검색</h1>
      <form method="get" action="/lab/search/results" className="lab-search-form" role="search" {...dk("search.form")}>
        <div className="lab-field">
          {noLabel ? <span>검색어</span> : <label htmlFor="lab-q">검색어</label>}
          <input id="lab-q" type="search" name="q" autoComplete="off" {...dk("search.input")} />
        </div>
        <div className="lab-field">
          <button type="submit" className="lab-button" {...dk("search.submit")}>
            검색
          </button>
        </div>
      </form>
    </>
  );
}
