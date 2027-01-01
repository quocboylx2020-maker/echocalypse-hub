# Hướng dẫn Triển khai & Sử dụng Hệ sinh thái EchoHub Global (Windows · GitHub Pages · Android PWA)

Hệ sinh thái công cụ cá nhân cho **Echocalypse: The Scarlet Covenant (Server Global — Android & Steam)** gồm:
1. **Web App Tĩnh (React + Vite + TypeScript + PWA)** với 6 Tab chuyên sâu.
2. **Kho dữ liệu JSON tách nhỏ (`public/data/*.json`)** tối ưu chi phí token khi cập nhật hằng tuần.
3. **Custom Skill `echocalypse-advisor`** trong Antigravity kèm **Lịch quét định kỳ** đọc cấu hình từ `public/data/account.json`.

---

## 1. Chạy Trực tiếp trên Máy tính Windows (Local)

Yêu cầu: Đã cài **Node.js 20+** (khuyến nghị Node.js 22 LTS) và **Git**.

```powershell
# 1. Mở PowerShell hoặc Terminal tại thư mục dự án
cd echocalypse-hub

# 2. Cài đặt thư viện (chỉ cần chạy lần đầu)
npm install

# 3. Mở môi trường chạy thử (Hot Reload)
npm run dev
```
- Mở trình duyệt trên Windows tại địa chỉ hiện trên màn hình (thường là `http://localhost:5173`).
- Kiểm tra tính hợp lệ của 6 file dữ liệu JSON bất kỳ lúc nào bằng lệnh:
  ```powershell
  node .agents/skills/echocalypse-advisor/scripts/data_guard.mjs validate-all
  ```

---

## 2. Đẩy Lên GitHub & Tự Động Deploy GitHub Pages (Miễn phí 100%)

Dự án đã tích hợp sẵn `.github/workflows/deploy.yml` và cơ chế nhận diện đường dẫn `base` tự động theo tên repository (`/<ten-repo>/`), không cần sửa code thủ công.

### Bước 1: Tạo Repository và Push Code từ Windows
```powershell
cd echocalypse-hub
git init
git add .
git commit -m "feat: initialize Echocalypse Global Hub PWA & Advisor Skill"
git branch -M main
git remote add origin https://github.com/<USERNAME_CUA_BAN>/echocalypse-hub.git
git push -u origin main
```

### Bước 2: Bật GitHub Pages qua GitHub Actions (Chỉ làm 1 lần duy nhất)
1. Truy cập trang Repository `echocalypse-hub` của bạn trên GitHub.
2. Vào **Settings** → mục **Pages** (cột menu bên trái).
3. Tại phần **Build and deployment** → mục **Source**, đổi từ *Deploy from a branch* sang **GitHub Actions**.
4. Chuyển sang tab **Actions** trên GitHub: workflow `Deploy Echocalypse Hub to GitHub Pages` sẽ tự động kiểm tra schema 6 file JSON, đóng gói bản PWA và xuất bản ra địa chỉ:
   `https://<USERNAME_CUA_BAN>.github.io/echocalypse-hub/`

*(Nếu bạn chưa kích hoạt workflow lần đầu do vừa bật Pages, chỉ cần vào tab **Actions** → chọn **Deploy Echocalypse Hub to GitHub Pages** → bấm **Run workflow**).*

---

## 3. Cài Đặt Như Ứng Dụng Riêng (PWA) Lên Màn Hình Chính Điện Thoại Android

1. Mở trình duyệt **Google Chrome** trên điện thoại Android, truy cập đường dẫn GitHub Pages vừa tạo:
   `https://<USERNAME_CUA_BAN>.github.io/echocalypse-hub/`
2. Nhấn biểu tượng menu **3 chấm (`⋮`)** ở góc trên bên phải Chrome.
3. Chọn **"Cài đặt ứng dụng" (Install app)** hoặc **"Thêm vào màn hình chính" (Add to Home screen)** → nhấn **Cài đặt**.
4. Biểu tượng tinh thể đỏ **EchoHub** sẽ xuất hiện ngay trên màn hình chính Android, mở toàn màn hình không có thanh địa chỉ trình duyệt và vẫn xem được dữ liệu ngay cả khi mất mạng!

---

## 4. Quy Trình Đồng Bộ Giữa Windows, Điện Thoại & Antigravity Không Lo Xung Đột

- **Khi cập nhật nhanh trên Điện thoại**:
  - Gọi lệnh `news` hoặc `code` trên Antigravity di động → Copy đoạn JSON kết quả → Mở app **EchoHub** → **Tab 5 (Tin & Code)** → bấm **"Dán nhanh JSON bản tin"** → Dán & Gộp.
  - Mọi thay đổi trên điện thoại (tick Gift Code đã nhập, chỉnh sao tướng, tick checklist ngày) được lưu tức thì vào `localStorage` kèm nhãn **"Đang dùng bản cục bộ"**.
- **Khi đẩy bản cập nhật lớn từ Windows lên GitHub**:
  - Từ điện thoại, bạn có thể vào **Tab 6 (Đồng bộ)** → bấm **"Xuất trọn gói `echocalypse_backup_YYYYMMDD.json`"** gửi sang PC nếu muốn lưu lại các thay đổi đã bấm trên điện thoại.
  - Sau khi PC/Antigravity cập nhật `public/data/*.json` và `git push` lên GitHub Pages, trên điện thoại bạn chỉ cần bấm nút **"Đồng bộ lại theo dữ liệu gốc trên web"** (hệ thống luôn tự lưu 1 bản dự phòng vào trình duyệt trước khi làm mới nên có thể bấm **Hoàn tác** bất cứ lúc nào).

---

## 5. Bảng Lệnh Tắt Custom Skill `echocalypse-advisor`

Gõ trực tiếp trong Antigravity (hoặc tạo tự động ở **Tab 6 → Trình Tạo Prompt Nhanh**):
- `audit` — Kiểm toán 3 nút thắt CP lớn nhất & xuất lộ trình 7/30 ngày.
- `team All` *(hoặc `team PvE` / `team Boss` / `team PvP`)* — Tối ưu sơ đồ 6 ô & thứ tự ra chiêu.
- `pack 250000 "mở trấn Carry"` — Đối chiếu gói nạp Global (+10% Joint Bills) và so sánh kịch bản Nạp vs Giữ ngân sách.
- `news 7` — Quét thông báo bảo trì (kể cả ảnh PNG), sự kiện Global 7 ngày qua & xuất JSON dán nhanh.
- `code` — Quét Gift Code Global mới nhất, tự lọc bỏ mã SEA và mã bạn đã nhập.
- `parse-img` *(đính kèm ảnh chụp màn hình game)* — Lập bảng trích xuất thông số chờ bạn duyệt `"OK"` rồi tự lưu vào JSON.
- `parse-video` *(đính kèm 1 video quay sơ lược toàn acc ≤ 100 MB hoặc ảnh trích từ Tab 2 → Trạm Kiểm toán Video)* — Phân tích toàn bộ ưu điểm, nhược điểm, mỏ CP thiếu, cách khắc phục + lộ trình 7/30 ngày, chờ `"OK"` rồi cập nhật trọn bộ JSON.
