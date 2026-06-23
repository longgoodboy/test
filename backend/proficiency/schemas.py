from typing import Any
from pydantic import BaseModel, Field


class ProficiencySkill(BaseModel):
    skill: str
    elo_rating: float = Field(alias="eloRating")
    cefr_level: str = Field(alias="cefrLevel")
    total_answers: int = Field(alias="totalAnswers")
    correct_answers: int = Field(alias="correctAnswers")
    accuracy: float


class UserProficiencyResponse(BaseModel):
    skills: list[ProficiencySkill]
    overall_cefr: str = Field(alias="overallCefr")
    placement_completed: bool = Field(alias="placementCompleted")


class PlacementQuestionOption(BaseModel):
    id: str
    text: str


class PlacementQuestion(BaseModel):
    id: str
    question_text: str = Field(alias="questionText")
    options: list[PlacementQuestionOption]
    cefr_level: str = Field(alias="cefrLevel")
    skill: str


class PlacementStartResponse(BaseModel):
    test_id: str = Field(alias="testId")
    question: PlacementQuestion
    total_questions: int = Field(alias="totalQuestions")


class PlacementAnswerRequest(BaseModel):
    test_id: str = Field(alias="testId")
    question_id: str = Field(alias="questionId")
    selected_option_id: str = Field(alias="selectedOptionId")


class PlacementResultInfo(BaseModel):
    cefr_level: str = Field(alias="cefrLevel")
    elo_rating: float = Field(alias="eloRating")
    total_questions: int = Field(alias="totalQuestions")
    correct_answers: int = Field(alias="correctAnswers")


class PlacementAnswerResponse(BaseModel):
    is_correct: bool = Field(alias="isCorrect")
    correct_option_id: str = Field(alias="correctOptionId")
    current_elo: float = Field(alias="currentElo")
    questions_remaining: int = Field(alias="questionsRemaining")
    next_question: PlacementQuestion | None = Field(None, alias="nextQuestion")
    result: PlacementResultInfo | None = None


class PlacementStatusResponse(BaseModel):
    placement_completed: bool = Field(alias="placementCompleted")
    cefr_level: str | None = Field(None, alias="cefrLevel")
