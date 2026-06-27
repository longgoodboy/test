import { AlertCircle, ArrowRight, Brain, CheckCircle2, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import { Card } from "../components/Card";
import { VirtualTutorWidget } from "../components/tutor/VirtualTutorWidget";
import { getPlacementStatus, startPlacementTest, submitPlacementAnswer } from "../services/proficiencyApi";
import type { PlacementQuestion } from "../services/types";

export function PlacementTestPage() {
  const navigate = useNavigate();
  const { mode, isLoading: isAuthLoading } = useAuth();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [testId, setTestId] = useState<string | null>(null);
  const [currentQuestion, setCurrentQuestion] = useState<PlacementQuestion | null>(null);
  const [totalQuestions, setTotalQuestions] = useState(25);
  const [questionsAnswered, setQuestionsAnswered] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [result, setResult] = useState<{ cefrLevel: string; eloRating: number } | null>(null);

  useEffect(() => {
    if (!isAuthLoading) {
      if (mode === "signed_out" || mode === "guest") {
        navigate("/auth");
      } else {
        void checkStatusAndStart();
      }
    }
  }, [isAuthLoading, mode, navigate]);

  const checkStatusAndStart = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const status = await getPlacementStatus();
      if (status.placementCompleted) {
        navigate("/dashboard");
        return;
      }
      const data = await startPlacementTest();
      setTestId(data.testId);
      setCurrentQuestion(data.question);
      setTotalQuestions(data.totalQuestions);
      setIsLoading(false);
    } catch (err: any) {
      console.error("Failed to start placement test:", err);
      if (err?.response?.status === 401) {
        setError("Phiên đăng nhập hết hạn hoặc chưa đăng nhập. Đang chuyển hướng...");
      } else {
        setError("Không thể tải bài kiểm tra. Vui lòng thử lại sau.");
      }
      setIsLoading(false);
    }
  };

  const handleOptionSelect = (optionId: string) => {
    if (isSubmitting) return;
    setSelectedOptionId(optionId);
  };

  const handleSubmit = async () => {
    if (!selectedOptionId || !testId || !currentQuestion) return;
    setIsSubmitting(true);
    try {
      const data = await submitPlacementAnswer(testId, currentQuestion.id, selectedOptionId);
      setQuestionsAnswered((prev) => prev + 1);

      if (data.questionsRemaining > 0 && data.nextQuestion) {
        setCurrentQuestion(data.nextQuestion);
        setSelectedOptionId(null);
      } else if (data.result) {
        setResult(data.result);
      }
    } catch (submitError) {
      console.error("Failed to submit answer:", submitError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinish = () => {
    navigate("/dashboard");
  };

  if (isAuthLoading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Loader2 className="h-8 w-8 animate-spin text-violet-600 dark:text-violet-300" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Card className="w-full max-w-lg border border-slate-200/90 bg-white/95 p-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.12)] dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-[0_24px_60px_rgba(2,6,23,0.48)]">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-red-100 dark:bg-red-500/12">
            <AlertCircle className="h-8 w-8 text-red-600 dark:text-red-300" />
          </div>
          <h1 className="mb-2 text-2xl font-bold text-slate-950 dark:text-slate-50">Lỗi</h1>
          <p className="mb-8 text-base font-medium leading-7 text-slate-700 dark:text-slate-200">{error}</p>
          <button className="primary-button w-full justify-center" onClick={() => navigate("/auth")}>
            Quay lại Đăng nhập
          </button>
        </Card>
      </div>
    );
  }

  if (result) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
        <Card className="w-full max-w-lg border border-slate-200/90 bg-white/95 p-8 text-center shadow-[0_24px_60px_rgba(15,23,42,0.12)] dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-[0_24px_60px_rgba(2,6,23,0.48)]">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 dark:bg-emerald-500/12">
            <CheckCircle2 className="h-8 w-8 text-green-600 dark:text-emerald-300" />
          </div>
          <h1 className="mb-2 text-2xl font-bold text-slate-950 dark:text-slate-50">Hoàn thành bài kiểm tra!</h1>
          <p className="mb-8 text-base font-medium leading-7 text-slate-700 dark:text-slate-200">
            Hệ thống đã xác định trình độ hiện tại của bạn là{" "}
            <strong className="text-violet-700 dark:text-violet-300">{result.cefrLevel}</strong> (Elo: {Math.round(result.eloRating)}).
            Các bài tập tiếp theo sẽ được tự động điều chỉnh cho phù hợp.
          </p>
          <button className="primary-button w-full justify-center" onClick={handleFinish}>
            Vào trang chủ
          </button>
        </Card>
      </div>
    );
  }

  const progressPercent = (questionsAnswered / totalQuestions) * 100;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <VirtualTutorWidget initialEvent="placement_intro" mode="placement" />

      <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b border-slate-200/90 bg-white/92 px-4 backdrop-blur md:px-8 dark:border-slate-800 dark:bg-slate-950/92">
        <div className="flex flex-1 items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-100 text-violet-700 shadow-sm dark:bg-violet-500/12 dark:text-violet-200">
            <Brain className="h-5 w-5" />
          </div>
          <h1 className="font-bold text-slate-950 dark:text-slate-50">Bài kiểm tra đầu vào</h1>
        </div>
        <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
          Câu {questionsAnswered + 1} / {totalQuestions}
        </div>
      </header>

      <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800">
        <div className="h-full bg-violet-600 transition-all duration-300 ease-in-out dark:bg-violet-400" style={{ width: `${progressPercent}%` }} />
      </div>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-2xl">
          {currentQuestion ? (
            <div className="animate-in fade-in slide-in-from-bottom-4 rounded-[2rem] border border-slate-200/90 bg-white/95 p-5 shadow-[0_28px_70px_rgba(15,23,42,0.10)] duration-500 md:p-8 dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-[0_28px_70px_rgba(2,6,23,0.46)]">
              <h2 className="mb-8 text-2xl font-bold leading-9 text-slate-950 md:text-3xl dark:text-slate-50">{currentQuestion.questionText}</h2>

              <div className="space-y-3">
                {currentQuestion.options.map((option: any) => (
                  <button
                    className={`flex w-full items-center rounded-2xl border-2 p-4 text-left font-semibold transition-all ${
                      selectedOptionId === option.id
                        ? "border-violet-500 bg-violet-50 text-violet-900 shadow-[0_14px_28px_rgba(124,58,237,0.10)] dark:border-violet-300 dark:bg-violet-50 dark:text-slate-950"
                        : "border-slate-200 bg-slate-50 text-slate-900 hover:border-violet-300 hover:bg-white dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:hover:border-violet-400 dark:hover:bg-slate-900"
                    }`}
                    disabled={isSubmitting}
                    key={option.id}
                    onClick={() => handleOptionSelect(option.id)}
                  >
                    <div
                      className={`mr-4 flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                        selectedOptionId === option.id
                          ? "border-violet-500 bg-violet-600 dark:border-violet-300 dark:bg-violet-400"
                          : "border-slate-400 dark:border-slate-500"
                      }`}
                    >
                      {selectedOptionId === option.id ? <div className="h-2 w-2 rounded-full bg-white" /> : null}
                    </div>
                    <span className="text-base leading-7">{option.text}</span>
                  </button>
                ))}
              </div>

              <div className="mt-8 flex justify-end">
                <button className="primary-button w-full justify-center md:w-auto" disabled={!selectedOptionId || isSubmitting} onClick={handleSubmit}>
                  {isSubmitting ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : null}
                  Tiếp tục
                  <ArrowRight className="ml-2 h-5 w-5" />
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
