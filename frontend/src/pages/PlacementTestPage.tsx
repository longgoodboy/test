import { ArrowRight, Brain, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card } from "../components/Card";
import { VirtualTutorWidget } from "../components/tutor/VirtualTutorWidget";
import { useAuth } from "../auth/AuthContext";
import {
  getPlacementStatus,
  startPlacementTest,
  submitPlacementAnswer,
} from "../services/proficiencyApi";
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
        checkStatusAndStart();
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
    } catch (error) {
      console.error("Failed to submit answer:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinish = () => {
    navigate("/dashboard");
  };

  if (isAuthLoading || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-lg p-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-red-100">
            <AlertCircle className="h-8 w-8 text-red-600" />
          </div>
          <h1 className="mb-2 text-2xl font-bold">Lỗi</h1>
          <p className="mb-8 text-slate-600">{error}</p>
          <button onClick={() => navigate("/auth")} className="primary-button w-full justify-center">
            Quay lại Đăng nhập
          </button>
        </Card>
      </div>
    );
  }

  if (result) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <Card className="w-full max-w-lg p-8 text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
            <CheckCircle2 className="h-8 w-8 text-green-600" />
          </div>
          <h1 className="mb-2 text-2xl font-bold">Hoàn thành bài kiểm tra!</h1>
          <p className="mb-8 text-slate-600">
            Hệ thống đã xác định trình độ hiện tại của bạn là{" "}
            <strong className="text-primary">{result.cefrLevel}</strong> (Elo: {Math.round(result.eloRating)}).
            Các bài tập tiếp theo sẽ được tự động điều chỉnh cho phù hợp.
          </p>
          <button onClick={handleFinish} className="primary-button w-full justify-center">
            Vào trang chủ
          </button>
        </Card>
      </div>
    );
  }

  const progressPercent = (questionsAnswered / totalQuestions) * 100;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <VirtualTutorWidget initialEvent="placement_intro" mode="placement" />
      <header className="sticky top-0 z-10 flex h-16 shrink-0 items-center border-b bg-white px-4 md:px-8">
        <div className="flex flex-1 items-center gap-3">
          <Brain className="h-6 w-6 text-primary" />
          <h1 className="font-bold">Bài kiểm tra đầu vào</h1>
        </div>
        <div className="text-sm font-medium text-slate-500">
          Câu {questionsAnswered + 1} / {totalQuestions}
        </div>
      </header>

      <div className="h-1.5 w-full bg-slate-100">
        <div
          className="h-full bg-primary transition-all duration-300 ease-in-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <main className="flex flex-1 items-center justify-center p-4">
        <div className="w-full max-w-2xl">
          {currentQuestion && (
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
              <h2 className="mb-8 text-2xl font-bold md:text-3xl">
                {currentQuestion.questionText}
              </h2>
              <div className="space-y-3">
                {currentQuestion.options.map((option: any) => (
                  <button
                    key={option.id}
                    onClick={() => handleOptionSelect(option.id)}
                    disabled={isSubmitting}
                    className={`flex w-full items-center rounded-2xl border-2 p-4 text-left font-medium transition-all ${
                      selectedOptionId === option.id
                        ? "border-primary bg-primary/5 text-primary"
                        : "border-slate-200 bg-white hover:border-primary/30 hover:bg-slate-50"
                    }`}
                  >
                    <div
                      className={`mr-4 flex h-6 w-6 items-center justify-center rounded-full border-2 ${
                        selectedOptionId === option.id
                          ? "border-primary bg-primary"
                          : "border-slate-300"
                      }`}
                    >
                      {selectedOptionId === option.id && (
                        <div className="h-2 w-2 rounded-full bg-white" />
                      )}
                    </div>
                    {option.text}
                  </button>
                ))}
              </div>
              <div className="mt-8 flex justify-end">
                <button
                  onClick={handleSubmit}
                  disabled={!selectedOptionId || isSubmitting}
                  className="primary-button w-full justify-center md:w-auto"
                >
                  {isSubmitting ? (
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  ) : null}
                  Tiếp tục
                  <ArrowRight className="ml-2 h-5 w-5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
