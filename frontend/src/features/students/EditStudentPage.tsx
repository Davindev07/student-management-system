import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getStudent, updateStudent } from "../../lib/api";
import type { StudentFormValues } from "../../types/academic";
import { Card, CardContent } from "../../components/ui/Surface";
import { ErrorState, Skeleton } from "../../components/ui/Feedback";
import { useToast } from "../../components/ui/Toast";
import { StudentForm } from "./StudentForm";

export function EditStudentPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [serverError, setServerError] = useState("");

  const { data: student, isLoading, isError, refetch } = useQuery({
    queryKey: ["student", id],
    queryFn: () => getStudent(id),
    enabled: Boolean(id),
    retry: 1
  });

  const updateMutation = useMutation({
    mutationFn: (values: StudentFormValues) => updateStudent(id, values),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      queryClient.invalidateQueries({ queryKey: ["student", id] });
      notify(`Updated ${updated.name}.`, "success");
      navigate("/students");
    },
    onError: () => {
      setServerError("Failed to update student record. Check your connection and try again.");
    }
  });

  const defaults = useMemo<StudentFormValues | undefined>(() => {
    if (!student) return undefined;
    return {
      name: student.name,
      rollNo: student.rollNo,
      className: student.className,
      email: student.email ?? "",
      phone: student.phone ?? "",
      dob: student.dob ?? "",
      address: student.address ?? ""
    };
  }, [student]);

  const handleSubmit = async (values: StudentFormValues) => {
    setServerError("");
    await updateMutation.mutateAsync(values);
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
        <h1 className="font-display text-[clamp(1.75rem,3vw,2.35rem)] font-medium tracking-[-0.025em] leading-tight">
          Edit student
        </h1>
        <p className="text-[0.95rem] text-text-muted mt-1">
          Update the student's profile details below.
        </p>
      </div>

      {isLoading && (
        <Card>
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      )}

      {isError && (
        <ErrorState
          title="Could not load student record"
          description="This record could not be fetched. Confirm the student ID exists and your local API or sample mode is enabled."
          onRetry={() => refetch()}
        />
      )}

      {!isLoading && !isError && defaults && (
        <Card>
          <CardContent className="p-6">
            <StudentForm
              defaultValues={defaults}
              submitLabel="Update student"
              submitVariant="warning"
              onSubmit={handleSubmit}
              serverError={serverError}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
