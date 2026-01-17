# LLM Compare - Journal Parser Evaluation

Compare how OpenAI, Claude, Gemini, and Grok parse casual journal entries into structured data. This tool helps you evaluate which LLM is best suited for your journaling app.

## Features

- **4 Provider Support**: OpenAI (GPT-4o), Anthropic Claude, Google Gemini, and xAI Grok
- **Parallel Execution**: All providers are called simultaneously for fast comparisons
- **System Prompt Support**: Configurable instructions for how LLMs should parse journal entries
- **Auto-Save Results**: Each comparison is saved to separate files per provider
- **JSON Detection**: Automatically formats and highlights JSON responses
- **Cost Tracking**: Real-time cost calculation based on token usage
- **Token Metrics**: Input/output/total token counts for each response
- **Latency Display**: Response time for each provider
- **Example Prompts**: Pre-configured test cases for journaling scenarios

## Setup

### 1. Clone and Install

```bash
cd llm-compare
npm install
```

### 2. Configure Environment Variables

Copy the example environment file and add your API keys:

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your API keys:

```env
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GEMINI_API_KEY=AIza...
XAI_API_KEY=xai-...
```

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 4. Build for Production

```bash
npm run build
npm start
```

## Using for Journal Parser Evaluation

### System Prompt

The tool comes pre-configured with a detailed journaling parser system prompt that instructs LLMs to:

1. Parse casual text into structured JSON
2. Extract activities with categories (exercise, nutrition, hydration, sleep, mood, work, social, health, finance, habit)
3. Include numeric values and units where applicable
4. Infer sentiment from context
5. Generate a summary

**Three preset options:**
- **Detailed**: Full instructions with examples (default)
- **Concise**: Shorter version with key rules
- **Minimal**: Ultra-compact instructions
- **Custom**: Edit freely

### Example Test Cases

Click any example button to test:

| Example | Description |
|---------|-------------|
| Exercise + Mood | Running with emotional state |
| Nutrition + Hydration | Meals and drinks tracking |
| Mixed Day | Full day with multiple activities |
| Health Tracking | Weight, sleep, medications |
| Social + Habits | Social events, reading, screen time |
| Minimal Input | Terse, comma-separated entries |
| Emotional Day | Stress, comfort eating, coping |

### Saved Results

Each comparison saves results to:

```
outputs/
└── 2024-01-15T10-30-45-123Z_abc123/
    ├── session.json      # Full session data
    ├── openai.json       # OpenAI structured result
    ├── openai.txt        # OpenAI raw response
    ├── claude.json
    ├── claude.txt
    ├── gemini.json
    ├── gemini.txt
    ├── grok.json
    └── grok.txt
```

### Comparing Results

After running comparisons, you can:

1. **Compare JSON structure**: Do all providers return the same schema?
2. **Check entry extraction**: Did each provider catch all activities?
3. **Evaluate categorization**: Are categories assigned correctly?
4. **Compare costs**: Which provider is most cost-effective?
5. **Review latency**: Which responds fastest?

## Changing Models

To change which model each provider uses, edit the `DEFAULT_MODEL` constant:

| Provider | File | Default Model |
|----------|------|---------------|
| OpenAI | `lib/providers/openai.ts` | `gpt-4o` |
| Claude | `lib/providers/claude.ts` | `claude-3-5-sonnet-20241022` |
| Gemini | `lib/providers/gemini.ts` | `gemini-1.5-flash` |
| Grok | `lib/providers/grok.ts` | `grok-2-1212` |

## Customizing the System Prompt

Edit `lib/journaling-prompts.ts` to:

1. Modify the default system prompt
2. Add new example prompts
3. Create alternative prompt variations

### Adding Categories

The system prompt defines these categories:
- `exercise`: Physical activities
- `nutrition`: Food and meals
- `hydration`: Drinks
- `sleep`: Sleep-related
- `mood`: Emotional state
- `work`: Work/productivity
- `social`: Social interactions
- `health`: Health observations
- `finance`: Money-related
- `habit`: Tracked habits
- `other`: Miscellaneous

Add new categories by updating:
1. The system prompt in `lib/journaling-prompts.ts`
2. The TypeScript type in `lib/types.ts`

## Updating Pricing

The pricing table is in `lib/pricing.ts`. Prices are in USD per 1 million tokens.

```typescript
const PRICING: Record<Provider, Record<string, PricingEntry>> = {
  openai: {
    "gpt-4o": { input: 2.50, output: 10.00 },
    "gpt-4o-mini": { input: 0.15, output: 0.60 },
    "_default": { input: 2.50, output: 10.00 },
  },
  // ... other providers
};
```

## API Reference

### POST /api/compare

Send a prompt to all providers and receive their responses.

**Request Body:**

```json
{
  "prompt": "ran 5 miles today, had 3 coffees",
  "systemPrompt": "Parse journal entries into JSON...",
  "settings": {
    "temperature": 0.3,
    "maxOutputTokens": 2048
  },
  "saveResults": true
}
```

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `prompt` | string | Yes | The journal entry text (max 32,000 chars) |
| `systemPrompt` | string | No | Instructions for parsing (max 16,000 chars) |
| `settings.temperature` | number | No | Sampling temperature (0-2), default 0.3 |
| `settings.maxOutputTokens` | number | No | Max tokens (1-16,384), default 2048 |
| `saveResults` | boolean | No | Save to files (default: true) |

**Response:**

```json
{
  "prompt": "ran 5 miles today, had 3 coffees",
  "systemPrompt": "...",
  "sessionId": "2024-01-15T10-30-45-123Z_abc123",
  "results": [
    {
      "provider": "openai",
      "model": "gpt-4o",
      "text": "{\"entries\":[...],\"summary\":\"...\"}",
      "usage": { "input": 500, "output": 256, "total": 756 },
      "costUsd": 0.003810,
      "latencyMs": 1234
    }
    // ... other providers
  ]
}
```

## Project Structure

```
├── app/
│   ├── api/compare/route.ts  # API endpoint
│   ├── layout.tsx            # Root layout
│   ├── page.tsx              # Main UI with system prompt
│   └── globals.css           # Styles
├── components/
│   └── ResultColumn.tsx      # Result display with JSON formatting
├── lib/
│   ├── providers/
│   │   ├── openai.ts         # OpenAI Responses API
│   │   ├── claude.ts         # Claude Messages API
│   │   ├── gemini.ts         # Google GenAI
│   │   └── grok.ts           # xAI Chat API
│   ├── journaling-prompts.ts # System prompts & examples
│   ├── file-saver.ts         # Result persistence
│   ├── pricing.ts            # Cost calculation
│   ├── rate-limit.ts         # Rate limiting
│   └── types.ts              # TypeScript types
├── outputs/                  # Saved comparison results
├── .env.local.example        # Environment template
└── package.json
```

## Security Notes

- API keys are only used server-side
- Prompts and responses are not logged
- Results saved locally only (add `outputs/` to `.gitignore`)
- Rate limiting: 10 requests/minute

## License

MIT
