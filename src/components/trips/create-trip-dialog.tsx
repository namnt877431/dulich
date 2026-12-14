"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { createTripAction } from "@/app/actions/trips";
import { tripSchema } from "@/lib/validations";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export function CreateTripDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors({});
    setLoading(true);

    const fd = new FormData(e.currentTarget);
    const raw = {
      name: fd.get("name") as string,
      description: fd.get("description") as string,
      start_date: fd.get("start_date") as string,
      end_date: fd.get("end_date") as string,
    };

    const result = tripSchema.safeParse(raw);
    if (!result.success) {
      const fieldErrors: Record<string, string> = {};
      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as string;
        fieldErrors[field] = issue.message;
      });
      setErrors(fieldErrors);
      setLoading(false);
      return;
    }

    try {
      const { error } = await createTripAction({
        name: result.data.name,
        description: result.data.description || null,
        start_date: result.data.start_date,
        end_date: result.data.end_date,
      });

      if (error) {
        setErrors({ form: error.message });
        setLoading(false);
        return;
      }

      setOpen(false);
      router.refresh();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Không tạo được chuyến đi. Vui lòng thử lại.";
      setErrors({ form: msg });
    } finally {
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        className="brutal-btn-lime flex items-center gap-2 px-6 py-3 text-sm"
      >
        <Plus className="h-5 w-5" strokeWidth={2.5} />
        Tạo chuyến đi mới
      </DialogTrigger>

      <DialogContent className="brutal-card rounded-xl ring-0 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="brutal-heading text-xl">
            Tạo chuyến đi mới
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label className="text-xs font-bold">
              Tên chuyến đi
            </Label>
            <Input
              name="name"
              placeholder="VD: Hè ở Đà Nẵng"
              className="brutal-input h-10 rounded-xl px-3"
              required
            />
            {errors.name && (
              <p className="text-sm font-bold text-red-500">{errors.name}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-bold">
              Mô tả
            </Label>
            <Textarea
              name="description"
              placeholder="Chuyến đi này về gì?"
              className="brutal-input rounded-xl px-3 py-2"
              rows={3}
            />
            {errors.description && (
              <p className="text-sm font-bold text-red-500">
                {errors.description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-bold">
                Ngày bắt đầu
              </Label>
              <Input
                name="start_date"
                type="date"
                className="brutal-input h-10 rounded-xl px-3"
                required
              />
              {errors.start_date && (
                <p className="text-sm font-bold text-red-500">
                  {errors.start_date}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-bold">
                Ngày kết thúc
              </Label>
              <Input
                name="end_date"
                type="date"
                className="brutal-input h-10 rounded-xl px-3"
                required
              />
              {errors.end_date && (
                <p className="text-sm font-bold text-red-500">
                  {errors.end_date}
                </p>
              )}
            </div>
          </div>

          {errors.form && (
            <div className="brutal-badge w-full justify-center bg-red-100 py-2 text-red-700">
              {errors.form}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={cn(
              "brutal-btn-lime w-full py-3 text-sm",
              loading && "cursor-not-allowed opacity-70"
            )}
          >
            {loading ? "Đang tạo..." : "Tạo chuyến đi"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
