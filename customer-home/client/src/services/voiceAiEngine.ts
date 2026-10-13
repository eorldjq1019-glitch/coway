/**
 * [COWAY VOICE AI ENGINE] 코웨이 렌탈/A/S/해피콜 특화 실시간 음성 대화 및 STT/TTS 엔진
 * Web Speech API 기반 음성 인식 & 감정 기반 음성 합성
 */

export interface VoiceTranscript {
  speaker: "AI" | "CUSTOMER";
  text: string;
  timestamp: string;
}

export interface VoiceCallState {
  isActive: boolean;
  isAiSpeaking: boolean;
  isListening: boolean;
  sentiment: "NEUTRAL" | "SATISFIED" | "CONCERNED" | "URGENT";
  symptomSummary: string;
}

export class CowayVoiceAiEngine {
  private recognition: any = null;
  private synthesis: SpeechSynthesis | null = null;
  private isListening = false;

  public onTranscript: (t: VoiceTranscript) => void = () => {};
  public onStateChange: (s: Partial<VoiceCallState>) => void = () => {};
  public onTicketCreated: (ticket: any) => void = () => {};

  constructor() {
    if (typeof window !== "undefined") {
      const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRec) {
        this.recognition = new SpeechRec();
        this.recognition.lang = "ko-KR";
        this.recognition.continuous = true;
        this.recognition.interimResults = false;

        this.recognition.onresult = (event: any) => {
          const text = event.results[event.results.length - 1][0].transcript.trim();
          if (text) this.handleCustomerSpeech(text);
        };
      }
      this.synthesis = window.speechSynthesis ?? null;
    }
  }

  public startCall(customerName = "고객님", productName = "아이콘 정수기 2") {
    this.onStateChange({ isActive: true, isListening: true, sentiment: "NEUTRAL" });
    const greeting = `안녕하세요 ${customerName}, 코웨이 스마트 케어 AI 고객센터입니다. ${productName} 관련하여 어떤 점을 도와드릴까요?`;
    this.speak(greeting);
    this.startListening();
  }

  public handleCustomerSpeech(text: string) {
    this.onTranscript({ speaker: "CUSTOMER", text, timestamp: new Date().toLocaleTimeString("ko-KR") });
    this.onStateChange({ isListening: false });

    // 코웨이 렌탈/A/S 지능형 룰 기반 즉시 응대
    let aiReply = "";
    let sentiment: VoiceCallState["sentiment"] = "NEUTRAL";

    if (text.includes("냉수") || text.includes("안 나와") || text.includes("고장")) {
      aiReply = "냉수가 나오지 않아 불편하셨겠습니다. 후면 통풍구에 이물질이 없는지 확인해 보시고, 계속되면 담당 상담원이 점검 일정을 안내해 드리겠습니다.";
      sentiment = "CONCERNED";
    } else if (text.includes("필터") || text.includes("교체")) {
      aiReply = "필터 교체 시기는 담당 상담원이 확인해 안내해 드리겠습니다.";
      sentiment = "SATISFIED";
    } else if (text.includes("렌탈") || text.includes("요금") || text.includes("할인")) {
      aiReply = "제휴카드 할인 조건은 담당 상담원이 견적에서 확인해 안내해 드리겠습니다.";
      sentiment = "SATISFIED";
    } else if (text.includes("해지") || text.includes("위약금")) {
      aiReply = "약정 기간과 위약금은 담당 상담원이 확인해 안내해 드리겠습니다.";
      sentiment = "URGENT";
    } else {
      aiReply = `말씀하신 "${text}" 내용은 담당 상담원이 확인해 연락드리겠습니다.`;
    }

    this.onStateChange({ sentiment, symptomSummary: text });
    setTimeout(() => {
      this.speak(aiReply);
    }, 400);
  }

  public speak(text: string) {
    this.onTranscript({ speaker: "AI", text, timestamp: new Date().toLocaleTimeString("ko-KR") });
    this.onStateChange({ isAiSpeaking: true });

    if (!this.synthesis) {
      setTimeout(() => this.finishAiSpeech(), 1500);
      return;
    }

    this.synthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "ko-KR";
    utterance.pitch = 1.05;
    utterance.rate = 1.02;

    const voices = this.synthesis.getVoices();
    const koVoice = voices.find(v => v.lang.startsWith("ko") && (v.name.includes("Natural") || v.name.includes("Google") || v.name.includes("SunHi"))) || voices.find(v => v.lang.startsWith("ko"));
    if (koVoice) utterance.voice = koVoice;

    utterance.onend = () => this.finishAiSpeech();
    utterance.onerror = () => this.finishAiSpeech();
    this.synthesis.speak(utterance);
  }

  private finishAiSpeech() {
    this.onStateChange({ isAiSpeaking: false, isListening: true });
    this.startListening();
  }

  public startListening() {
    if (this.recognition && !this.isListening) {
      try {
        this.recognition.start();
        this.isListening = true;
      } catch (e) {}
    }
  }

  public stopListening() {
    this.isListening = false;
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch (e) {}
    }
  }

  public endCall() {
    if (this.synthesis) this.synthesis.cancel();
    this.stopListening();
    this.onStateChange({ isActive: false, isAiSpeaking: false, isListening: false });
  }
}
