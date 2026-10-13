import { useState, useEffect, useMemo } from "react";
import { PhoneCall, PhoneOff, Mic, Sparkles, Volume2, ShieldAlert, CheckCircle2, History, AlertTriangle } from "lucide-react";
import { CowayVoiceAiEngine, type VoiceTranscript, type VoiceCallState } from "@/services/voiceAiEngine";
import { AudioWaveformVisualizer } from "./AudioWaveformVisualizer";
import { Button } from "@/components/ui/button";
import "./AdminAiCallCenterBoard.css";

export function AdminAiCallCenterBoard() {
  const [engine] = useState(() => new CowayVoiceAiEngine());
  const [transcripts, setTranscripts] = useState<VoiceTranscript[]>([]);
  const [callState, setCallState] = useState<VoiceCallState>({
    isActive: false,
    isAiSpeaking: false,
    isListening: false,
    sentiment: "NEUTRAL",
    symptomSummary: "",
  });

  const [selectedProduct, setSelectedProduct] = useState("아이콘 정수기 2");
  const [customerName, setCustomerName] = useState("김코웨이");

  useEffect(() => {
    engine.onTranscript = (t) => setTranscripts((prev) => [...prev, t]);
    engine.onStateChange = (s) => setCallState((prev) => ({ ...prev, ...s }));
    return () => engine.endCall();
  }, [engine]);

  const handleToggleCall = () => {
    if (callState.isActive) {
      engine.endCall();
    } else {
      setTranscripts([]);
      engine.startCall(customerName, selectedProduct);
    }
  };

  const sampleScenarios = [
    { label: "❄️ 냉수 미출수 고장", prompt: "정수기에서 냉수가 갑자기 안 나와요. 어떻게 해야 하나요?" },
    { label: "💧 필터 잔여 교체 알림", prompt: "필터 교체 알림 빨간불이 떴는데 언제 배송되나요?" },
    { label: "💰 렌탈 결합 할인 문의", prompt: "공기청정기랑 같이 결합하면 렌탈료가 얼마나 할인되나요?" },
    { label: "🚨 위약금/해지 문의", prompt: "약정 기간 3년 지났는데 해지 시 위약금이 발생하나요?" },
  ];

  return (
    <div className="admin-callcenter-board">
      <header className="callcenter-header">
        <div>
          <span className="callcenter-kicker"><Sparkles size={13} /> COWAY UNIVERSAL VOICE AI</span>
          <h1>AI 응대 연습 (시뮬레이터)</h1>
          <p>브라우저 음성 인식으로 응대 문장을 연습합니다. 실제 전화 연결·상담 접수·문자 발송은 하지 않습니다.</p>
        </div>
        <div className="callcenter-top-actions">
          <Button
            className={callState.isActive ? "callcenter-hangup-btn" : "callcenter-start-btn"}
            onClick={handleToggleCall}
          >
            {callState.isActive ? <PhoneOff size={16} /> : <PhoneCall size={16} />}
            {callState.isActive ? "통화 종료" : "AI 음성 통화 시작"}
          </Button>
        </div>
      </header>

      <div className="callcenter-grid">
        {/* 좌측: 실시간 음성 통화 & 파형 시뮬레이터 */}
        <section className="callcenter-panel voice-sim-panel">
          <div className="panel-title-row">
            <h3><Volume2 size={16} /> 실시간 음성 통화 시뮬레이터</h3>
            <span className={`status-pill ${callState.isActive ? "live" : "idle"}`}>
              {callState.isActive ? (callState.isAiSpeaking ? "AI 발화 중..." : "고객 음성 대기 중...") : "통화 대기"}
            </span>
          </div>

          <div className="caller-setup-box">
            <div>
              <label>고객 성함</label>
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} disabled={callState.isActive} />
            </div>
            <div>
              <label>상담 대상 제품</label>
              <select value={selectedProduct} onChange={(e) => setSelectedProduct(e.target.value)} disabled={callState.isActive}>
                <option value="아이콘 정수기 2">아이콘 정수기 2 (CHP-7211N)</option>
                <option value="노블 공기청정기2">노블 공기청정기2 (AP-2021A)</option>
                <option value="룰루 더블케어 비데">룰루 더블케어 비데 (BAS38-A)</option>
                <option value="비렉스 안마베드">비렉스 안마베드 (MB-01)</option>
              </select>
            </div>
          </div>

          <AudioWaveformVisualizer isSpeaking={callState.isAiSpeaking} isListening={callState.isListening} />

          <div className="scenario-chips">
            <span className="chips-label">⚡ 빠른 고객 음성 시나리오 시뮬레이션:</span>
            <div className="chips-list">
              {sampleScenarios.map((sc, idx) => (
                <button
                  key={idx}
                  className="scenario-chip-btn"
                  disabled={!callState.isActive || callState.isAiSpeaking}
                  onClick={() => engine.handleCustomerSpeech(sc.prompt)}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 우측: 실시간 STT 통화 녹취록 & 실시간 감정/VOC 분석 */}
        <section className="callcenter-panel transcript-panel">
          <div className="panel-title-row">
            <h3><History size={16} /> 실시간 STT 통화 녹취록</h3>
            <span className={`sentiment-badge ${callState.sentiment.toLowerCase()}`}>
              감정 분석: {callState.sentiment}
            </span>
          </div>

          <div className="transcript-box">
            {transcripts.length === 0 ? (
              <div className="empty-transcripts">
                <Mic size={24} />
                <p>통화를 시작하면 실시간 음성 인식(STT) 녹취록이 표시됩니다.</p>
              </div>
            ) : (
              transcripts.map((item, idx) => (
                <div key={idx} className={`transcript-bubble ${item.speaker.toLowerCase()}`}>
                  <div className="bubble-header">
                    <strong>{item.speaker === "AI" ? "🤖 코웨이 AI 상담원" : `👤 ${customerName}`}</strong>
                    <small>{item.timestamp}</small>
                  </div>
                  <p>{item.text}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
