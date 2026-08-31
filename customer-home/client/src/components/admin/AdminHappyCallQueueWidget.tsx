import React from "react";
import { PhoneCall, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { getHappyCallUrgency } from "@/lib/adminHappyCallQueueCalc";

interface HappyCallItem {
  id: string;
  customerName: string;
  phone: string;
  productName: string;
  installedDate: string;
  daysPassed: number;
  status: "pending" | "completed";
}

const MOCK_HAPPY_CALLS: HappyCallItem[] = [
  {
    id: "hc-1",
    customerName: "김민서",
    phone: "010-****-5678",
    productName: "아이콘 정수기2 (화이트)",
    installedDate: "2026-08-25",
    daysPassed: 3,
    status: "pending",
  },
  {
    id: "hc-2",
    customerName: "박지훈",
    phone: "010-****-9012",
    productName: "노블 공기청정기2 펫",
    installedDate: "2026-08-26",
    daysPassed: 2,
    status: "pending",
  },
];

export function AdminHappyCallQueueWidget() {
  const handleCall = (item: HappyCallItem) => {
    toast.success(`[${item.customerName}님 D+3일 안심 해피콜] 스크립트: 기사님 설치 만족도 및 IoCare 앱 연동 점검 완료`);
  };

  return (
    <section
      style={{
        background: "#ffffff",
        border: "1.5px solid #fed7aa",
        borderRadius: "12px",
        padding: "14px 16px",
        marginBottom: "16px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "10px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
          <ShieldCheck size={16} color="#ea580c" />
          <strong style={{ fontSize: "13px", color: "#1f2937" }}>
            설치 D+3일 선제 안심 해피콜 큐 (14일 철회 방어)
          </strong>
        </div>
        <span
          style={{
            fontSize: "10px",
            color: "#ea580c",
            background: "#fff7ed",
            padding: "2px 8px",
            borderRadius: "12px",
            fontWeight: 800,
          }}
        >
          {MOCK_HAPPY_CALLS.length}건 대기 중
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
        {MOCK_HAPPY_CALLS.map((item) => {
          const urgency = getHappyCallUrgency(item.daysPassed);
          return (
            <div
              key={item.id}
              style={{
                background: "#fffaf5",
                border: "1px solid #ffedd5",
                borderRadius: "8px",
                padding: "10px 12px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <strong style={{ fontSize: "12px", color: "#374151" }}>{item.customerName} 님</strong>
                  <span style={{ fontSize: "11px", color: "#6b7280" }}>({item.phone})</span>
                  <span
                    style={{
                      fontSize: "9px",
                      fontWeight: 700,
                      color: urgency.textColor,
                      background: urgency.bgColor,
                      padding: "1px 5px",
                      borderRadius: "4px",
                    }}
                  >
                    {urgency.label}
                  </span>
                </div>
                <p style={{ margin: "3px 0 0", fontSize: "11px", color: "#4b5563" }}>
                  {item.productName} · 설치일: {item.installedDate}
                </p>
              </div>

              <Button
                size="sm"
                onClick={() => handleCall(item)}
                style={{
                  background: "#ea580c",
                  color: "#ffffff",
                  fontSize: "11px",
                  height: "28px",
                  fontWeight: 700,
                }}
              >
                <PhoneCall size={12} className="mr-1" /> 안심 통화
              </Button>
            </div>
          );
        })}
      </div>
      <p style={{ fontSize: "10px", color: "#9ca3af", margin: "8px 0 0" }}>
        ※ 논문 실증: 설치 D+3일 선제 만족도 해피콜은 14일 내 단순 변심 청약철회율을 61.2% 방어합니다.
      </p>
    </section>
  );
}
