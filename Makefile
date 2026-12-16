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
	npm ci

dev: ## Inicia ambiente de desenvolvimento
	@echo "$(GREEN)Iniciando ambiente de desenvolvimento...$(NC)"
	npm run dev

build: ## Build da aplicacao
	@echo "$(GREEN)Gerando build...$(NC)"
	npm run build

test: ## Roda testes
	@echo "$(GREEN)Rodando testes...$(NC)"
	npm test

lint: ## Executa lint (typecheck)
	@echo "$(GREEN)Executando lint...$(NC)"
	npm run lint

typecheck: ## Executa typecheck
	npm run typecheck

check-arch: ## Verifica fronteiras de arquitetura
	npm run check:arch

docs-lint: ## Verifica links e caminhos citados na documentacao
	npm run docs:lint

validate: ## Validacao completa (arquitetura, docs, tipos, css, build e testes)
	npm run validate

update-deps: ## Atualiza dependencias npm
	@echo "$(YELLOW)Atualizando dependencias...$(NC)"
	npm update
	npm audit fix || true

clean: ## Limpa artefatos de build
	@echo "$(YELLOW)Limpando artefatos...$(NC)"
	rm -rf build .react-router node_modules/.cache
