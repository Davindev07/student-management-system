import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { addStudent, isSampleModeEnabled } from "../../lib/api";
import type { StudentFormValues } from "../../types/academic";
import { Card, CardContent, StatusBadge } from "../../components/ui/Surface";
import { useToast } from "../../components/ui/Toast";
import { StudentForm } from "./StudentForm";

export function AddStudentPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [serverError, setServerError] = useState("");
  const sampleMode = isSampleModeEnabled();

  const createMutation = useMutation({
    mutationFn: addStudent,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      notify(`Added ${created.name} (${created.rollNo}).`, "success");
      navigate("/students");
    },
    onError: () => {
      setServerError(
        "Failed to save student record. Verify required fields and ensure your local API or sample mode is active."
      );
    }
  });

  const handleSubmit = async (values: StudentFormValues) => {
    setServerError("");
    await createMutation.mutateAsync(values);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <Link
          to="/students"
          className="inline-flex items-center gap-1.5 text-[0.875rem] font-medium text-text-muted hover:text-text no-underline mb-3"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to students
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] leading-tight">
            Add student
          </h1>
          {sampleMode && <StatusBadge tone="warning">Sample mode</StatusBadge>}
        </div>
        <p className="text-[0.95rem] text-text-muted mt-1">
          Enter the student's details below. Required fields are marked with an asterisk.
        </p>
      </div>

      <Card>
        <CardContent className="p-6">
          <StudentForm
            submitLabel="Save student"
            onSubmit={handleSubmit}
            serverError={serverError}
          />
        </CardContent>
      </Card>
    </div>
  );
}
