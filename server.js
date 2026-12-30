const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const PORT = 3000;
const WAN_LATENCY_MS = 800;

function validate({username = "", email = "", password = ""}) {
    const errors = [];
    if (username.trim().length < 3) errors.push("Username phải >= 3 ký tự");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.push("Email không hợp lệ");
    if (password.length < 6) errors.push("Password phải >= 6 ký tự");
    return errors;
}

const server = http.createServer((req, res) => {
    if (req.method === "GET" && req.url === "/") {
        res.writeHead(200, {"Content-Type": "text/html; charset=utf-8"});
        return fs.createReadStream(path.join(__dirname, "index.html")).pipe(res);
    }

    if (req.method === "POST" && req.url === "/register") {
        let body = "";
        req.on("data", (chunk) => {body += chunk;});
        req.on("end", () => {
            setTimeout(() => {
                let data;
                try {
                    data = JSON.parse(body || "{}");
                } catch {
                    res.writeHead(400, {"Content-Type": "application/json"});
                    return res.end(JSON.stringify({ok: false, errors: ["JSON không hợp lệ"]}));
                }

                const errors = validate(data);
                res.writeHead(errors.length ? 400 : 200, { "Content-Type": "application/json" });
                res.end(JSON.stringify(
                errors.length ? { ok: false, errors } : { ok: true, message: "Đăng ký thành công!" }
                ));
            }, WAN_LATENCY_MS);
        });
        return;
    }

    res.writeHead(404);
    res.end("Not found");
});

server.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));