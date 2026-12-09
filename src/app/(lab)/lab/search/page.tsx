import { dk } from "@/lib/lab/catalog";

export const metadata = { title: "상품 검색" };

export default function LabSearchPage() {
  return (
    <>
      <h1 {...dk("search.title")}>상품 검색</h1>
      <form method="get" action="/lab/search/results" className="lab-search-form" role="search" {...dk("search.form")}>
        <div className="lab-field">
          <label htmlFor="lab-q">검색어</label>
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
