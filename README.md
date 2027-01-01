# EchoHub Global — Hệ sinh thái Quản trị Echocalypse: The Scarlet Covenant

Công cụ cá nhân cho người chơi **Echocalypse: The Scarlet Covenant (Server Global — Android & Steam)**, chạy mượt trên máy tính Windows lẫn điện thoại Android (cài được như PWA) và kết nối trực tiếp với Custom Skill `echocalypse-advisor` trên Antigravity.

## Thành phần chính
- **Web App tĩnh 6 Tab (React 19 + Vite 8 + TypeScript + PWA, giao diện Scarlet Covenant)**:
  1. **Tổng quan (Trạm Chỉ Huy Awakener)**: CP, ngân sách còn lại, Top 3 nút thắt CP, checklist Hằng ngày / 7 ngày / 30 ngày, sự kiện đếm ngược & kho Gift Code 1 chạm.
  2. **Kho Case, Kiểm toán CP & Trạm Kiểm toán Video (`parse-video`)**: CRUD hồ sơ Case (MR/UR/SSR theo Phe & Sao), theo dõi 9 hệ thống tăng CP bản Global, bảng xếp hạng ưu tiên và **Trạm Kiểm toán Video** cho phép tải video quay màn hình game lên xem trước, đo chuẩn dung lượng/độ nét, tự trích 6 khung hình PNG mốc, tạo prompt `parse-video` 1 chạm và dán JSON kết quả phân tích trực tiếp.
  3. **Xây dựng Đội hình**: 4 chế độ (PvE, Boss, PvP, Tháp/Sự kiện), đối chiếu sẵn sàng từ `roster.json`, sơ đồ chiến trường 6 ô Hàng trước / Hàng sau & thứ tự ra chiêu.
  4. **Tối ưu Gói nạp**: So sánh GTarcade Web (+10% Joint Bills), Steam Wallet, Google Play Android; tính tổ hợp mốc Joint Bills trừ số dư có sẵn; luôn đặt cạnh kịch bản **Nạp** vs **Chờ (0 ₫)**.
  5. **Bản tin & Gift Code**: Lọc tin, trạng thái nguồn quét, ẩn mã đã nhập & nút **Dán nhanh JSON bản tin** (hỗ trợ cả khối ```` ```json ````).
  6. **Đồng bộ & Antigravity**: Xuất lẻ / xuất trọn gói `echocalypse_backup_YYYYMMDD.json`, nhập có kiểm tra schema + tự sao lưu, hoàn tác từng file về bản Web & Trình tạo Prompt nhanh cho đủ 7 lệnh.
- **Kho dữ liệu tách nhỏ (`public/data/*.json`)**: `account.json`, `roster.json`, `teams.json`, `packs.json`, `news.json`, `meta_notes.json` (tối ưu token khi cập nhật định kỳ).
- **Custom Skill Antigravity**: `.agents/skills/echocalypse-advisor/SKILL.md` (`audit`, `team`, `pack`, `news`, `code`, `parse-img`, `parse-video`) kèm script `data_guard.mjs`.

## Lệnh nhanh trên Windows / Local
```powershell
npm install
npm run dev       # Chạy thử local
npm run verify    # Chạy đủ: lint + validate 6 file JSON + unit test + build PWA
```

Xem hướng dẫn chi tiết cách đẩy lên GitHub Pages và cài PWA lên màn hình chính Android tại **[README_DEPLOY.md](./README_DEPLOY.md)**.
