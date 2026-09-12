# Contributing to GovernIQ

Thank you for your interest in contributing to GovernIQ! This document provides guidelines for contributing to the project.

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm 9+
- Git

### Setup

1. Fork the repository
2. Clone your fork:
   ```bash
   git clone https://github.com/YOUR_USERNAME/GovernIQ.git
   cd GovernIQ
   ```

3. Install dependencies:
   ```bash
   npm install
   ```

4. Start development server:
   ```bash
   npm run dev
   ```

## Development Workflow

1. Create a new branch for your feature:
   ```bash
   git checkout -b feature/your-feature-name
   ```

2. Make your changes and test them

3. Run linter:
   ```bash
   npm run lint
   ```

4. Run type check:
   ```bash
   npm run type-check
   ```

5. Commit your changes:
   ```bash
   git commit -m "feat: add your feature description"
   ```

6. Push to your fork:
   ```bash
   git push origin feature/your-feature-name
   ```

7. Create a Pull Request

## Commit Message Convention

We follow conventional commits:

- `feat:` New feature
- `fix:` Bug fix
- `docs:` Documentation changes
- `style:` Code style changes (formatting, etc.)
- `refactor:` Code refactoring
- `test:` Adding or updating tests
- `chore:` Maintenance tasks

Example:
```
feat: add data quality metrics dashboard
fix: resolve responsive layout issues
docs: update README with installation steps
```

## Code Style

- Use TypeScript for type safety
- Follow existing code structure and naming conventions
- Add JSDoc comments for complex functions
- Keep components small and focused
- Use meaningful variable and function names

## Project Structure

```
src/
├── components/       # Reusable components
├── data/           # Data management and mock data
├── hooks/          # Custom React hooks
├── pages/          # Page components
├── types/          # TypeScript type definitions
└── utils/          # Helper functions
```

## Reporting Issues

When reporting issues, please include:

- Clear description of the problem
- Steps to reproduce
- Expected behavior
- Actual behavior
- Screenshots (if applicable)
- Environment details (OS, browser, Node version)

## License

By contributing to GovernIQ, you agree that your contributions will be licensed under the MIT License.
