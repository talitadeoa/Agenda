# ============================================================================
# Makefile - Comandos de automacao focados no app
# ============================================================================
# Uso: make [comando]
# Lista de comandos: make help
# ============================================================================

.PHONY: help install dev build test lint typecheck check-arch docs-lint validate clean update-deps

GREEN  := \033[0;32m
YELLOW := \033[0;33m
NC     := \033[0m

help: ## Mostra esta ajuda
	@echo "Comandos disponiveis:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  $(GREEN)%-15s$(NC) %s\n", $$1, $$2}'

install: ## Instala dependencias
	@echo "$(GREEN)Instalando dependencias...$(NC)"
	pnpm install --frozen-lockfile

dev: ## Inicia ambiente de desenvolvimento
	@echo "$(GREEN)Iniciando ambiente de desenvolvimento...$(NC)"
	pnpm run dev

build: ## Build da aplicacao
	@echo "$(GREEN)Gerando build...$(NC)"
	pnpm run build

test: ## Roda testes
	@echo "$(GREEN)Rodando testes...$(NC)"
	pnpm test

lint: ## Executa lint (typecheck)
	@echo "$(GREEN)Executando lint...$(NC)"
	pnpm run lint

typecheck: ## Executa typecheck
	pnpm run typecheck

check-arch: ## Verifica fronteiras de arquitetura
	pnpm run check:arch

docs-lint: ## Verifica links e caminhos citados na documentacao
	pnpm run docs:lint

validate: ## Validacao completa (arquitetura, docs, tipos, css, build e testes)
	pnpm run validate

update-deps: ## Atualiza dependencias (pnpm)
	@echo "$(YELLOW)Atualizando dependencias...$(NC)"
	pnpm update
	pnpm audit --fix || true

clean: ## Limpa artefatos de build
	@echo "$(YELLOW)Limpando artefatos...$(NC)"
	rm -rf build .react-router node_modules/.cache
