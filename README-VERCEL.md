# TÀI XỈU MD5 — web app (static)

Bản web tài xỉu 3 xúc xắc, giao diện & tài nguyên lấy từ source `netwin` (bundle TaiXiuMD5):
logo, chip cược 1K–50M, bát, nút TÀI/XỈU, khung popup… Toàn bộ chạy **client-side**, không cần backend.

## Chạy thử trên máy
```bash
npx serve .
# hoặc: python3 -m http.server 8080
```

## Deploy lên Vercel (3 cách, chọn 1)

**Cách 1 — kéo thả (nhanh nhất)**
1. Vào https://vercel.com/new
2. Kéo thả **cả thư mục** này (hoặc file .zip) vào ô "Deploy"
3. Xong, Vercel trả về domain `*.vercel.app`

**Cách 2 — Vercel CLI**
```bash
npm i -g vercel
cd <thư-mục-này>
vercel --prod
```

**Cách 3 — GitHub**
```bash
git init && git add . && git commit -m "taixiu md5"
git remote add origin <repo-cua-ban> && git push -u origin main
```
Rồi vào Vercel → Import Project → chọn repo → Deploy (Framework: **Other**, không cần build command,
Output Directory: `.`).

`vercel.json` đã cấu hình sẵn cache cho `/assets` và vài header bảo mật, không cần sửa gì.

## Cấu trúc
```
index.html            # giao diện bàn cược
assets/css/style.css  # theme đỏ–vàng, responsive (portrait + landscape)
assets/js/app.js      # vòng lặp phiên, xúc xắc 3D, cược, lịch sử, soi cầu, chat
assets/img/*          # tài nguyên gốc lấy từ bundle TaiXiuMD5
manifest.json         # PWA (thêm vào màn hình chính)
vercel.json
```

## Luật & thông số (sửa trong `assets/js/app.js`)
| Thông số | Giá trị | Chỗ sửa |
|---|---|---|
| Thời gian đặt cược | 25s | `CFG.bettingMs` |
| Thời gian lắc/mở bát | 5.2s | `CFG.rollingMs` |
| Thời gian hiện kết quả | 4.2s | `CFG.resultMs` |
| Số dư khởi tạo | 5.000.000 xu | `CFG.startBalance` |
| Danh sách chip | 1K…50M | `CHIPS` |

- Tổng 11–17 = **TÀI**, 4–10 = **XỈU**, bộ ba (111…666) → TÀI/XỈU đều thua.
- Trả thưởng 1:1. Số dư & lịch sử lưu ở `localStorage`.

> Đây là bản mô phỏng giải trí bằng xu ảo, không có giao dịch tiền thật.
