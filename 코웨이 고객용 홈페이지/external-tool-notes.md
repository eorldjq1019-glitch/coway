# 외부 이미지 합성 대안 메모

제품 사진을 실제 주거 공간에 자연스럽게 합성하는 배경 작업을 검토하면서 다음 공식 문서를 확인했다.

- Google Gemini Image Generation은 여러 이미지 참조를 입력으로 받아 이미지 편집·생성을 지원한다. 제품 사진과 공간 구성을 함께 참조하는 방식에 활용 가능하다. 현재 연결된 API 키는 이미지 모델 요청 한도가 없어 실행하지 못했다.
  - https://ai.google.dev/gemini-api/docs/image-generation
- ComfyUI는 이미지 편집, 참조 조건화, 마스크·합성 기능을 제공하는 오픈 소스 워크플로 도구다. 로컬 실행은 무료지만 현재 작업 환경에는 GPU가 없다.
  - https://github.com/comfy-org/ComfyUI
- Comfy Cloud 공식 안내에는 카드 없이 실제 GPU 실행 5회를 제공한다고 명시되어 있다. 다만 이 작업 세션에서는 계정 연결·승인이 아직 완료되지 않았다.
  - https://comfy.org/cloud/pricing/
