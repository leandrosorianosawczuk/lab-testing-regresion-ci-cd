import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  stages: [
    { duration: "20s", target: 5 },
    { duration: "40s", target: 5 },
    { duration: "20s", target: 15 },
    { duration: "40s", target: 15 },
    { duration: "20s", target: 0 }
  ],
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
    checks: ["rate>0.99"]
  }
};

export default function () {
  const health = http.get(`${BASE_URL}/api/health`);
  check(health, {
    "health responde HTTP 200": (r) => r.status === 200
  });

  const rooms = http.get(`${BASE_URL}/api/rooms`);
  check(rooms, {
    "consulta de habitaciones responde HTTP 200": (r) => r.status === 200
  });

  const payload = JSON.stringify({
    roomId: "R101",
    guestName: `Load Test VU-${__VU}-ITER-${__ITER}`,
    nights: 2
  });

  const reservation = http.post(
    `${BASE_URL}/api/reservations`,
    payload,
    { headers: { "Content-Type": "application/json" } }
  );

  check(reservation, {
    "reserva creada HTTP 201": (r) => r.status === 201
  });

  sleep(1);
}
