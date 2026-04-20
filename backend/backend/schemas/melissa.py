"""Schémas pour le chatbot Melissa."""

from pydantic import BaseModel


class ChatMessage(BaseModel):
    """Un message dans la conversation."""

    role: str  # 'user' ou 'assistant'
    content: str


class ChatRequest(BaseModel):
    """Requête de chat Melissa."""

    question: str
    conversation_history: list[ChatMessage] | None = None


class ChatResponse(BaseModel):
    """Réponse de Melissa."""

    response: str
    urgency: str | None = None
    next_actions: list[str] | None = None
    context_summary: dict | None = None
