import { Brain, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "../../components/Card";
import { getProficiencyMe, readCachedProficiency } from "../../services/proficiencyApi";
import type { UserProficiency } from "../../services/types";

export function ProficiencyCard() {
  const { t } = useTranslation();
  const [data, setData] = useState<UserProficiency | null>(() => readCachedProficiency());
  const [isLoading, setIsLoading] = useState(() => !readCachedProficiency());

  useEffect(() => {
    const controller = new AbortController();

    getProficiencyMe({ signal: controller.signal })
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        if (import.meta.env.DEV) {
          console.error("Failed to load proficiency", err);
        }
      })
      .finally(() => {
        setIsLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, []);

  if (isLoading) {
    return (
      <Card className="animate-pulse p-6">
        <div className="h-6 w-32 rounded-md bg-slate-200" />
        <div className="mt-4 space-y-3">
          <div className="h-4 w-full rounded-md bg-slate-200" />
          <div className="h-4 w-full rounded-md bg-slate-200" />
          <div className="h-4 w-2/3 rounded-md bg-slate-200" />
        </div>
      </Card>
    );
  }

  if (!data) return null;

  return (
    <Card className="overflow-hidden">
      <div className="border-b bg-primary/5 p-4 md:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-white p-2 text-primary shadow-sm">
              <Brain className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold">{t("progress.proficiency.title")}</h3>
              <p className="text-sm text-slate-500">{t("progress.proficiency.subtitle")}</p>
            </div>
          </div>
          <div className="flex flex-col items-end">
            <span className="rounded-full bg-primary px-3 py-1 text-sm font-bold text-white">{data.overallCefr}</span>
          </div>
        </div>
      </div>

      <div className="p-4 md:p-6">
        <div className="space-y-5">
          {data.skills.map((skill: any) => {
            const skillNameMap: Record<string, string> = {
              vocabulary: t("progress.proficiency.skills.vocabulary"),
              grammar: t("progress.proficiency.skills.grammar"),
              reading: t("progress.proficiency.skills.reading"),
            };
            const label = skillNameMap[skill.skill] || skill.skill;
            const progress = Math.min(100, (skill.eloRating / 1500) * 100);

            return (
              <div className="space-y-2" key={skill.skill}>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-700">{label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{t("progress.proficiency.elo", { value: Math.round(skill.eloRating) })}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-semibold text-slate-700">{skill.cefrLevel}</span>
                  </div>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full bg-primary transition-all duration-1000 ease-in-out" style={{ width: `${progress}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-6 flex items-center gap-2 rounded-xl bg-blue-50 p-4 text-sm text-blue-700">
          <TrendingUp className="h-5 w-5" />
          <p>{t("progress.proficiency.helper")}</p>
        </div>
      </div>
    </Card>
  );
}
