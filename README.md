# Lecture 01 – Client-Server Form-Validation Split Layout

## Thông tin chung

| Mục | Thông tin |
| :--- | :--- |
| **Trường / Khoa** | Khoa Công nghệ Thông tin 2, Học viện Công nghệ Bưu chính Viễn thông – Phân viện Thành phố Hồ Chí Minh (PTITHCM) |
| **Môn học phần** | `INT1405` – Hệ thống Phân tán (Distributed Systems) |
| **Sinh viên thực hiện** | Võ Nguyễn Bảo Hưng |
| **Mã sinh viên (MSSV)** | `N23DCCN092` |
| **Email sinh viên** | `n23dccn092@student.ptithcm.edu.vn` |

---

## Mô tả bài tập

- **Chương / Bài giảng:** Chương 1 (Lecture 01 – Overview & System Architectures)
- **Nhóm bài tập:** Group 1 – Attendance Labs
- **Tên bài tập:** Client-Server Form-Validation Split Layout
- **Ngôn ngữ / Stack:** Architecture / Web (Node.js HTTP + HTML/JavaScript)
- **Yêu cầu kỹ thuật cốt lõi:** Design a client-server split architecture offloading input validation to the client to hide WAN latency.
- **Sản phẩm bàn giao (Deliverables):** Architecture diagram, latency-hiding rationale, client/server interface split.
- **Tiêu chí đánh giá (Rubric – 10 điểm):**
  - **Architecture & Latency-Hiding Rationale (40%):** Clear justification of client-side validation to minimize synchronous RTTs.
  - **Client-Server Split & Interface Design (35%):** Well-defined boundary between client validation and server authoritative checks.
  - **Edge-Case & Security Considerations (25%):** Addresses server-side re-validation to prevent client tampering.

---

## Hướng dẫn cài đặt và thực thi

1. **Cài đặt:** Yêu cầu **Node.js (v18+)** (không cần cài thêm package ngoài).
2. **Chạy server:**
   ```bash
   cd lect1
   node server.js
   ```
3. **Thao tác kiểm thử:**
   - Mở trình duyệt tại `http://localhost:3000`.
   - Thử gửi dữ liệu sai khi **tắt** và **bật** checkbox *Local Validation (Task 2 - Latency Hiding)* để so sánh độ trễ (~800 ms so với `< 1 ms`).
   - Kiểm thử server-side re-validation bằng lệnh trực tiếp (bỏ qua JS client):
     ```bash
     curl -i -X POST http://localhost:3000/register -H "Content-Type: application/json" -d '{"username":"a","email":"abc","password":"123"}'
     ```

---

## Ảnh chụp màn hình kết quả chạy chương trình

![Kết quả chạy chương trình Lecture 01](screenshots/demo.png)

---

## Báo cáo kỹ thuật & Kết quả thực nghiệm chi tiết

**Môn học:** Các Hệ Thống Phân Tán (Distributed Systems)  
**Tài liệu tham khảo:** `Lect01_Overview.pdf` (Slide 9, 10, 21 — Tanenbaum & van Steen, Chapters 1 & 2)  
**Mã nguồn:** [server.js](server.js), [index.html](index.html)

---

## 1. Mục tiêu

Thiết kế và cài đặt kiến trúc phân tách **Client–Server** cho biểu mẫu đăng ký nhằm minh họa kỹ thuật **Latency Hiding** (ẩn độ trễ mạng WAN), duy trì ảo giác về một hệ thống thống nhất (*The Illusion of One*):

- **Task 1 (Traditional Server-only):** Validate hoàn toàn phía server, quan sát độ trễ round-trip (~800 ms) ngay cả khi gửi dữ liệu sai.
- **Task 2 (Latency Hiding):** Chuyển logic kiểm tra định dạng xuống client (JavaScript) để phản hồi tức thì (`< 1 ms`) trước khi phát sinh HTTP request.
- **Task 3 (Authoritative Server Re-validation & Analysis):** Giữ lớp kiểm tra bắt buộc phía server tại ranh giới tin cậy (*trust boundary*) để chống client bypass/tampering, đo hiệu năng và đối chiếu với **8 Giả định Sai lầm của Peter Deutsch**.

---

## 2. Sơ đồ kiến trúc & Phân tách giao diện (Client–Server Split)

### 2.1. Sơ đồ kiến trúc (Architecture Diagram)

```text
+--------------------------------------------+         WAN (RTT ~800 ms)        +--------------------------------------------+
|               CLIENT (Browser)             |                                  |         SERVER (Node.js :3000)             |
|                index.html                  |                                  |                 server.js                  |
|                                            |                                  |                                            |
|  [Form Input]                              |                                  |  GET /                                     |
|       |                                    |                                  |    -> 200 OK (Content-Type: text/html)     |
|       v                                    |                                  |                                            |
|  +----------------------------------+      |                                  |  POST /register                            |
|  | Local Validation (validateLocal) |      |                                  |    [1] Simulate WAN_LATENCY_MS = 800 ms    |
|  |  - username.trim().length >= 3   |      |                                  |    [2] JSON.parse() -> 400 if malformed    |
|  |  - email regex check             |      |   POST /register (JSON)          |    [3] Authoritative validate(data)        |
|  |  - password.length >= 6          |------->-------------------------------->|        (Trust Boundary - chống bypass)     |
|  +----------------------------------+      |   (chỉ gửi khi hợp lệ ở Task 2)  |    [4] Trả 400 {ok:false, errors:[...]}    |
|       |                                    |                                  |        hoặc 200 {ok:true, message:...}     |
|       +--[Invalid ở Task 2]--> Phản hồi    |<---------------------------------|                                            |
|           tức thì (<1ms), 0 network RTT    |   HTTP 200 / 400 (JSON)          |                                            |
+--------------------------------------------+                                  +--------------------------------------------+
```

### 2.2. Phân tách giao diện Client–Server (Interface Split)

| Lớp / Thành phần | Trách nhiệm | Ranh giới tin cậy |
| :--- | :--- | :--- |
| **Client (`index.html`)** | Render form, chạy `validateLocal()` khi bật chế độ Latency Hiding, chặn sớm dữ liệu sai định dạng để triệt tiêu WAN RTT, đo thời gian bằng `performance.now()`. | **Không tin cậy (Untrusted):** Người dùng có thể tắt JS hoặc gọi trực tiếp HTTP API. |
| **HTTP Interface** | `GET /` → `200 OK` (`text/html; charset=utf-8`)<br>`POST /register` với body `{"username": string, "email": string, "password": string}` → `200 OK` `{"ok": true, "message": "..."}` hoặc `400 Bad Request` `{"ok": false, "errors": [...]}`. | Giao tiếp JSON qua HTTP/1.1. |
| **Server (`server.js`)** | Giả lập WAN latency `800 ms`, kiểm tra cú pháp JSON (`400` nếu malformed JSON), và **luôn chạy lại** `validate(data)` trước khi chấp nhận đăng ký. | **Ranh giới tin cậy (Authoritative Trust Boundary).** |

**Quy tắc kiểm tra dữ liệu (đồng bộ ở cả Client và Server):**
- `username`: tối thiểu 3 ký tự (sau khi `trim()`).
- `email`: đúng định dạng cơ bản (`^[^\s@]+@[^\s@]+\.[^\s@]+$`).
- `password`: tối thiểu 6 ký tự.

---

## 3. Kết quả thực nghiệm & Đo lường thực tế

### 3.1. So sánh hiệu năng (Performance Delta)

| Kịch bản kiểm thử | Task 1: Server-only | Task 2: Local Validation | Số request mạng (T1 → T2) | Performance Delta |
| :--- | :---: | :---: | :---: | :---: |
| **Dữ liệu sai** (`a`, `abc`, `123`) | `827.80 ms` (`400`) | **< 1 ms** (~0.1–0.5 ms) | 1 → **0** | Giảm **~827 ms (~99.9%)** |
| **Dữ liệu đúng** (`alice`, `alice@test.com`, `123456`) | `826.58 ms` (`200`) | `~826 ms` (`200`) | 1 → 1 | ~0 ms (vẫn cần 1 RTT lên server) |

### 3.2. Kiểm chứng bảo mật & edge-case phía Server (Bypass Test Trace)

Gửi trực tiếp HTTP request tới `http://127.0.0.1:3000` (bỏ qua hoàn toàn trình duyệt và `validateLocal()`):

```text
GET / -> 200 | Content-Type=text/html; charset=utf-8 | 37.89ms
POST /register (bad JSON) -> 400 | 825.49ms | {"ok":false,"errors":["JSON không hợp lệ"]}
POST /register (invalid fields bypass) -> 400 | 827.80ms | {"ok":false,"errors":["Username phải >= 3 ký tự","Email không hợp lệ","Password phải >= 6 ký tự"]}
POST /register (valid fields) -> 200 | 826.58ms | {"ok":true,"message":"Đăng ký thành công!"}
```

**Nhận xét:**
- Khi dữ liệu sai được kiểm tra tại client (Task 2), độ trễ WAN ~800 ms biến mất hoàn toàn vì không có HTTP request nào được gửi đi.
- Khi kẻ tấn công hoặc client bị chỉnh sửa gửi trực tiếp JSON sai cú pháp (`{bad json`) hoặc trường không hợp lệ qua `POST /register`, server vẫn xử lý an toàn không crash và chặn lại với mã `400 Bad Request`.

---

## 4. Phân tích theo 8 Giả định Sai lầm của Peter Deutsch

### Các giả định được giảm thiểu
1. **#5. Latency is zero (Độ trễ bằng 0) — Giảm thiểu trực tiếp:** Tránh trả chi phí round-trip (~800 ms) cho các lỗi nhập liệu có thể phát hiện cục bộ.
2. **#6. Bandwidth is infinite (Băng thông vô hạn) — Giảm thiểu gián tiếp:** Loại bỏ request chứa dữ liệu không hợp lệ ngay tại client, giảm tải mạng và CPU cho server.
3. **#7. Transport cost is zero (Chi phí truyền tải bằng 0) — Giảm thiểu gián tiếp:** Giảm số lượt gọi API dư thừa ở quy mô lớn.

### Các giả định KHÔNG được giải quyết & yêu cầu bảo mật
- **#2. The network is secure (Mạng an toàn):** Client luôn có thể bị can thiệp (tắt JS, dùng `curl`/Postman/script gửi thẳng lên `/register`). Vì vậy **server bắt buộc phải re-validate toàn bộ payload** và kiểm tra lỗi parse JSON an toàn.
- **#1. The network is reliable (Mạng đáng tin cậy):** Request hợp lệ gửi qua WAN vẫn có thể mất gói hoặc timeout, đòi hỏi cơ chế retry/error-handling phía client trong môi trường thực tế.

---

## 5. Kết luận

Kiến trúc phân tách Client–Server với **client-side validation** ẩn thành công độ trễ WAN (~827 ms → < 1 ms) cho các thao tác nhập lỗi, đồng thời **authoritative server-side re-validation** bảo vệ toàn vẹn dữ liệu trước các yêu cầu giả mạo hoặc bỏ qua giao diện trình duyệt.
