export interface HappyCallUrgency {
  isUrgent: boolean;
  textColor: string;
  bgColor: string;
  label: string;
}

export function getHappyCallUrgency(daysPassed: number): HappyCallUrgency {
  const isUrgent = daysPassed >= 3;
  return {
    isUrgent,
    textColor: isUrgent ? "#b91c1c" : "#d97706",
    bgColor: isUrgent ? "#fee2e2" : "#fef3c7",
    label: `설치 D+${daysPassed}일 (골든타임)`,
  };
}
