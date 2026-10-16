import { buildAppointmentInput, type AppointmentFormContext } from "@/lib/appointmentForm";
import { toast } from "sonner";

export interface SubmitAppointmentArgs {
  form: {
    date: string;
    startTime: string;
    durationMin: number;
    type: "installation" | "home_visit";
    agentId: string;
    agentName: string;
    notes: string;
  };
  customer: AppointmentFormContext;
  keyFor: (fp: string) => string;
  mutate: (input: any) => void;
}

export function handleAppointmentSubmit({
  form,
  customer,
  keyFor,
  mutate,
}: SubmitAppointmentArgs): boolean {
  const result = buildAppointmentInput(form, customer);
  if (!result.ok) {
    toast.error(result.error);
    return false;
  }
  const fp = JSON.stringify(result.input);
  const requestId = keyFor(fp);
  mutate({ ...result.input, requestId });
  return true;
}
