# 📁 Configuration Files

Arquivos de configuração organizados por categoria.

## Estrutura

### `build/`
Configurações de build e bundler:
- `vite.config.ts` - Configuração do Vite (bundler)
- `capacitor.config.ts` - Configuração do Capacitor (mobile)
- `react-router.config.ts` - Configuração do React Router

### `styles/`
Configurações de CSS e estilos:
- `tailwind.config.ts` - Configuração do Tailwind CSS
- `.stylelintrc.cjs` - Regras de linting para CSS

### `env/`
Arquivos de ambiente:
- `.env.example` - Variáveis de ambiente de exemplo
- `.env.example.full` - Exemplo completo com todas as variáveis

> ⚠️ `.env` local é gitignored por segurança

### `deploy/`
Configurações de deployment:
- `vercel.json` - Configuração do Vercel

## Arquivos na raiz

Mantêm-se na raiz por serem essenciais ao Node.js:
- `package.json` - Dependências e scripts npm
- `tsconfig.json` - Configuração do TypeScript
- `Makefile` - Comandos de automação
- `.gitignore` - Arquivos ignorados pelo Git
