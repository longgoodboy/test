from backend.proficiency.service import calculate_elo_update, elo_to_cefr

def test_elo_calculation():
    # New user (K=40), gets an average question (500) right
    new_elo = calculate_elo_update(user_elo=500.0, question_difficulty=500.0, is_correct=True, total_answers=0)
    assert new_elo == 520.0  # expected = 0.5, actual = 1, diff = +0.5, 0.5*40 = +20
    
    # New user gets it wrong
    new_elo_wrong = calculate_elo_update(user_elo=500.0, question_difficulty=500.0, is_correct=False, total_answers=0)
    assert new_elo_wrong == 480.0 # expected = 0.5, actual = 0, diff = -0.5, -0.5*40 = -20
    
    # Experienced user (K=20)
    exp_elo = calculate_elo_update(user_elo=500.0, question_difficulty=500.0, is_correct=True, total_answers=50)
    assert exp_elo == 510.0 # 0.5*20 = +10


def test_elo_to_cefr():
    assert elo_to_cefr(500) == "A1"
    assert elo_to_cefr(650) == "A2"
    assert elo_to_cefr(950) == "B1"
    assert elo_to_cefr(1250) == "B2"
