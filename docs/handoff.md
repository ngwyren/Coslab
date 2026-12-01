# Ghi chú làm tiếp (1/12/2026)

## Lấy code về máy khác

```bash
git clone https://github.com/ngwyren/Coslab.git   # máy đã có repo thì: git pull
cd Coslab
python -m http.server 8000
```

Mở `http://localhost:8000`. Không cần cài gì, không có bước build.

## Đã xong (đã push lên main)

- **Gradient màu → Trong suốt học theo Illustrator** (file `gradient test.ai`, kiểu Classic):
  stop 0% opacity vẫn giữ màu riêng của nó (đen `#231F20`). Vì vậy màu vừa nhạt dần vừa ngả về
  màu đó, và màu với độ trong cùng chạy theo một midpoint. Đã áp dụng cho thanh blend, 2D, 3D và
  HQ (`CLEAR_INK`, `fadeColour` trong `js/render/lipstick-svg.js`). 2D lệch bản Illustrator 1–2/255.
- **3D**: cổ của thân đặc chìm dưới nắp mờ dần, không còn hình ellipse hay vệt trong nắp.
- **HQ**: chỗ còn màu thì không thấy ren cổ, cây cọ hay ruột bên trong. Cách làm: lớp lót trắng ngay
  dưới lớp màu, mở dần theo cùng "veil" với 3D, và thân được cắt đúng mặt phẳng seam (`cutAt`).

## Việc còn dở

1. **HQ, thân: có một vệt chuyển hơi gắt** ở chỗ lớp lót trắng bắt đầu mở, khoảng 30% từ đầu màu đậm
   xuống. Ví dụ: mẫu `peach-fizz` trên `cl-sc04`, nắp `#e5554f` → Clear, thân Clear → `#e5554f`,
   ảnh 600×750, 160 samples: ở y≈395–412 giữa thân, R tụt từ 177 xuống 168.
   - Chỗ sửa: `js/render/hq-render.js`, đoạn "white lining" trong vòng lặp parts
     (`tex[lining] = greyMap(...)`).
   - Hướng sửa: cho lớp lót mở chậm và dài hơn, hoặc cho độ mở của lót bám theo độ dày lớp màu
     (`skinAlpha`) thay vì `smoothstep` VEIL `[0.1, 0.75]`.
   - Kiểm tra: render thử 1 ảnh rồi đo màu cột giữa thân, phải đổi đều, không có bậc.
2. **Ảnh Archive vẫn là gradient cũ**, cần render lại theo `docs/archive-renders.md`. Render 1 ảnh
   thử cho chủ dự án xem trước rồi mới chạy cả loạt.

## Quy ước làm việc

- Trả lời bằng tiếng Việt, ngắn gọn.
- Đẩy thẳng lên `main`. Sửa file JS/CSS nào thì tăng `?v=` của file đó trong `index.html`. Hiện tại:
  `lipstick-svg.js` v=57, `preview3d.js` v=95, `hq-render.js` v=131, `editor.js` v=103.
- Thanh blend, 2D, 3D và HQ phải khớp nhau.
- Không ghi đè bản nháp Studio (localStorage `coslab.draft`). Test trong tab riêng, không điều
  khiển tab trình duyệt người dùng đang dùng.
- Render 1 ảnh thử trước mọi đợt render dài.
- Không để API key trong code hay chat. Key Gemini chỉ nằm ở Cloudflare Secret `GEMINI_API_KEY`.
- File `zz-*` là đồ test cục bộ, đã được `.gitignore` bỏ qua, không commit.
