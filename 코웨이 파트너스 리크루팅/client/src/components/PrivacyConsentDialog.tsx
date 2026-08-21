import React from "react";
import { privacyConsentSections } from "@/lib/privacyConsent";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

type PrivacyConsentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAccept: () => void;
};

export function PrivacyConsentDialog({ open, onOpenChange, onAccept }: PrivacyConsentDialogProps) {
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="privacy-dialog" showCloseButton={false}><DialogHeader><p className="privacy-dialog-kicker">PRIVACY CONSENT</p><DialogTitle>개인정보 수집 및 이용 동의</DialogTitle><DialogDescription>상담 신청 전 아래 내용을 확인해 주세요.</DialogDescription></DialogHeader><div className="privacy-dialog-body">{privacyConsentSections.map((section) => <section key={section.title} className={section.emphasis ? "privacy-retention" : ""}><h2>{section.title}</h2><p>{section.emphasis ? <><strong>{section.emphasis}</strong>{section.content.replace(`${section.emphasis} `, " ")}</> : section.content}</p></section>)}<p className="privacy-notice">본 동의 문구는 현재 운영 기준입니다. 실제 공개 전 귀사의 개인정보 처리방침 및 내부 보관 정책과 일치하는지 최종 검토해 주세요.</p></div><DialogFooter className="privacy-dialog-actions"><DialogClose asChild><button type="button" className="privacy-close">닫기</button></DialogClose><button type="button" className="privacy-accept" onClick={onAccept}>내용 확인하고 동의하기</button></DialogFooter></DialogContent></Dialog>;
}
