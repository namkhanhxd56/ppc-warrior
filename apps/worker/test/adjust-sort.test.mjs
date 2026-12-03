// Điều chỉnh Campaign (src/adjust/bulk-etl.js queryRows): sắp xếp theo chỉ số nào cũng phải giữ
// các dòng của 1 campaign đi LIỀN NHAU (lỗi 03/12/2026: sort Spend làm dòng Product Targeting của
// campaign Auto văng khỏi dòng Campaign của nó).
import { queryRows, rowKey } from "../src/adjust/bulk-etl.js";

let ok = 0, bad = 0;
const t = (n, c, x = "") => { c ? ok++ : bad++; console.log(`${c ? "✓" : "✗"} ${n}${x ? " — " + x : ""}`); };

const L = [
  { cid: "A", e: "Campaign", sp: 10, sa: 0, acos: null, name: "auto a" },
  { cid: "A", e: "Product Targeting", sp: 2, acos: null },
  { cid: "A", e: "Product Targeting", sp: 8, acos: null },
  { cid: "A", e: "Ad Group", sp: 10 },
  { cid: "B", e: "Campaign", sp: 5, acos: 0.2, name: "kw b" },
  { cid: "B", e: "Keyword", sp: 5, acos: 0.2 },
  { cid: "C", e: "Campaign", sp: 7, acos: 0.5, name: "kw c" },
  { cid: "C", e: "Keyword", sp: 7, acos: 0.5 }
];
const seq = (q) => queryRows(L, q).rows.map((r) => r.cid + ":" + r.e[0] + r.sp).join(" ");
const contiguous = (q) => {
  const ids = queryRows(L, q).rows.map((r) => r.cid), seen = new Set();
  return ids.every((c, i) => { const okk = i === 0 || c === ids[i - 1] || !seen.has(c); seen.add(c); return okk; });
};

for (const [s, d] of [["grp"], ["sp", "desc"], ["sp", "asc"], ["acos", "desc"], ["acos", "asc"], ["name", "asc"], ["clk", "desc"]])
  t(`sort ${s} ${d || ""}: campaign liền khối`, contiguous({ sort: s, dir: d }), seq({ sort: s, dir: d }));

t("Spend ↓: campaign theo spend dòng Campaign, con theo entity rồi spend",
  seq({ sort: "sp", dir: "desc" }) === "A:C10 A:A10 A:P8 A:P2 C:C7 C:K7 B:C5 B:K5", seq({ sort: "sp", dir: "desc" }));
t("Spend ↑: đảo thứ tự campaign", seq({ sort: "sp", dir: "asc" }).startsWith("B:C5 B:K5 C:C7"), seq({ sort: "sp", dir: "asc" }));
t("ACoS ↓: spend không sales (∞) lên đầu", seq({ sort: "acos", dir: "desc" }).startsWith("A:C10"), seq({ sort: "acos", dir: "desc" }));
const kwOnly = queryRows(L, { sort: "sp", dir: "desc", filters: { entity: ["Keyword", "Product Targeting"] } }).rows.map((r) => r.cid + r.sp).join(" ");
t("lọc chỉ Target (không có dòng Campaign): vẫn gom theo campaign", kwOnly === "A8 A2 C7 B5", kwOnly);

// "Ẩn dòng đã chỉnh" = lọc thật: số dòng + tổng không tính dòng đang có thay đổi chờ
const kB = rowKey(L[4]); // dòng Campaign B (spend 5)
const h = queryRows(L, { sort: "grp", filters: { hidePending: true }, pendingKeys: [kB] });
t("hidePending: bỏ dòng đã chỉnh khỏi tổng dòng", h.total === L.length - 1 && !h.rows.some((r) => rowKey(r) === kB), String(h.total));
t("hidePending: bỏ khỏi tổng Spend", h.agg.sp === 17, String(h.agg.sp));
const h0 = queryRows(L, { sort: "grp", pendingKeys: [kB] });
t("không bật ẩn thì giữ nguyên", h0.total === L.length && h0.agg.sp === 22, `${h0.total} ${h0.agg.sp}`);

console.log(`${ok}/${ok + bad} đạt`);
process.exit(bad ? 1 : 0);
