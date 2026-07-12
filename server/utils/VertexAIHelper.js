import OpenAI from "openai";
import {dsl_prompt} from "./Prompts.js";

const openai = new OpenAI({
    apiKey: process.env.ANTHROPIC_API_KEY,
    baseURL: "https://sdlc-llm.ukg.int/v1",
    defaultHeaders: {
        "Connection": "close",
    },
});

const MODEL = process.env.LLM_MODEL || "claude-opus-4-6";

export async function generate(prompt, stacktrace, files, diffs) {
    const systemPrompt = `You are a helpful assistant that is expert in debugging Java and SQL. You always give output in JSON format as described in the prompt`;

    const userContent = [prompt, stacktrace, files.join('\n'), diffs.join('\n')].join('\n\n');

    const tools = [
        {
            type: "function",
            function: {
                name: "analyze_log",
                description: "Analyze a Java stack trace and return the root cause, the most likely JIRA ticket responsible, and alternate candidates.",
                parameters: {
                    type: "object",
                    properties: {
                        ticket_id: {
                            type: "string",
                            description: "The JIRA ticket ID most likely responsible for this error, or null if unknown"
                        },
                        solution: {
                            type: "string",
                            description: "Explanation of the root cause and how to fix it"
                        },
                        alternate_diffs: {
                            type: "array",
                            description: "Other candidate JIRA tickets that could be responsible",
                            items: {
                                type: "object",
                                properties: {
                                    ticket_id: { type: "string" },
                                    reason: { type: "string" }
                                },
                                required: ["ticket_id", "reason"]
                            }
                        }
                    },
                    required: ["ticket_id", "solution", "alternate_diffs"]
                }
            }
        }
    ];

    try {
        const resp = await openai.chat.completions.create({
            model: MODEL,
            max_tokens: 8192,
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userContent }
            ],
            tools,
            tool_choice: { type: "function", function: { name: "analyze_log" } },
        });

        console.log(JSON.stringify(resp));
        const toolCall = resp.choices[0].message.tool_calls[0];
        return JSON.parse(toolCall.function.arguments);

    } catch (error) {
        console.error('Error generating content:', error);
    }
}


export async function generate_dsl(query) {
    const systemPrompt = `You are an Elasticsearch Query DSL expert. Your primary task is to convert natural language queries into optimized Elasticsearch Query DSL JSON based on the provided index schema. You specialize in understanding user intent, selecting the correct aggregation types, and ensuring field-specific query logic. Do not use Slop in Query DSL.`;

    const userContent = [query, dsl_prompt].join('\n\n');

    const tools = [
        {
            type: "function",
            function: {
                name: "generate_dsl",
                description: "Convert a natural language query into an Elasticsearch Query DSL object.",
                parameters: {
                    type: "object",
                    properties: {
                        message: {
                            type: "string",
                            description: "A human-readable explanation of what the query does"
                        },
                        dsl: {
                            type: "object",
                            description: "The Elasticsearch Query DSL JSON object"
                        }
                    },
                    required: ["message", "dsl"]
                }
            }
        }
    ];

    try {
        const resp = await openai.chat.completions.create({
            model: MODEL,
            max_tokens: 8192,
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: userContent }
            ],
            tools,
            tool_choice: { type: "function", function: { name: "generate_dsl" } },
        });

        console.log(JSON.stringify(resp));
        const toolCall = resp.choices[0].message.tool_calls[0];
        return JSON.parse(toolCall.function.arguments);

    } catch (error) {
        console.error('Error generating content:', error);
    }
}

