import { useMemo, useState } from 'react';

function createUserTurn(content) {
	return {
		id: crypto.randomUUID(),
		role: 'user',
		content,
	};
}

function createAssistantTurn(content) {
	return {
		id: crypto.randomUUID(),
		role: 'assistant',
		content,
	};
}

async function readStreamingText(response, onChunk) {
	if (!response.body) {
		return await response.text();
	}

	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let accumulated = '';

	while (true) {
		const { done, value } = await reader.read();

		if (done) {
			break;
		}

		const chunk = decoder.decode(value, { stream: true });
		accumulated += chunk;
		onChunk(accumulated);
	}

	return accumulated;
}

export default function AIChatPanel({ assistantName = 'Luna', modelName = 'luna-local', responseLength = 'balanced' }) {
	const [sessionId] = useState(() => crypto.randomUUID());
	const [prompt, setPrompt] = useState('Explain how prompt engineering, memory, and RAG fit together in Luna.');
	const [messages, setMessages] = useState(() => [
		createAssistantTurn(`I am ${assistantName}. Ask about LLMs, streaming, tool calling, memory, or retrieval.`),
	]);
	const [streaming, setStreaming] = useState(true);
	const [status, setStatus] = useState('Idle');
	const [metadata, setMetadata] = useState(null);
	const [error, setError] = useState('');

	const canSend = useMemo(() => prompt.trim().length > 0 && status !== 'Sending…', [prompt, status]);

	async function handleSubmit(event) {
		event.preventDefault();

		const content = prompt.trim();

		if (!content) {
			return;
		}

		setError('');
		setStatus(streaming ? 'Streaming…' : 'Sending…');
		setMetadata(null);

		const nextMessages = [...messages, createUserTurn(content)];
		setMessages(nextMessages);
		setPrompt('');

		try {
			if (streaming) {
				const response = await fetch('/api/ai/chat/stream', {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						sessionId,
						message: content,
						assistantName,
						responseLength,
						modelPreference: modelName,
						conversation: nextMessages,
					}),
				});

				if (!response.ok) {
					throw new Error(`Request failed with status ${response.status}`);
				}

				let assistantContent = '';
				setMessages((currentMessages) => [...currentMessages, createAssistantTurn(assistantContent)]);

				assistantContent = await readStreamingText(response, (partialText) => {
					setMessages((currentMessages) => {
						const updatedMessages = [...currentMessages];
						updatedMessages[updatedMessages.length - 1] = {
							...updatedMessages[updatedMessages.length - 1],
							content: partialText,
						};
						return updatedMessages;
					});
				});

				setMessages((currentMessages) => {
					const updatedMessages = [...currentMessages];
					updatedMessages[updatedMessages.length - 1] = {
						...updatedMessages[updatedMessages.length - 1],
						content: assistantContent,
					};
					return updatedMessages;
				});
			} else {
				const response = await fetch('/api/ai/chat', {
					method: 'POST',
					headers: {
						'Content-Type': 'application/json',
					},
					body: JSON.stringify({
						sessionId,
						message: content,
						assistantName,
						responseLength,
						modelPreference: modelName,
						conversation: nextMessages,
					}),
				});

				if (!response.ok) {
					throw new Error(`Request failed with status ${response.status}`);
				}

				const result = await response.json();
				setMessages((currentMessages) => [...currentMessages, createAssistantTurn(result.answer)]);
				setMetadata({
					focus: result.focus,
					provider: result.provider,
					model: result.model,
					memoryMatches: result.memoryMatches,
					knowledgeMatches: result.knowledgeMatches,
					toolSuggestions: result.toolSuggestions,
				});
			}

			setStatus('Ready');
		} catch (caughtError) {
			setError(caughtError instanceof Error ? caughtError.message : 'Failed to contact the AI service.');
			setStatus('Idle');
		}
	}

	return (
		<div className="w-full max-w-6xl overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/55 shadow-[0_24px_80px_rgba(2,6,23,0.45)] backdrop-blur-xl">
			<div className="border-b border-white/10 px-6 py-5 md:px-8">
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div>
						<p className="text-xs uppercase tracking-[0.4em] text-cyan-300/80">AI Integration</p>
						<h2 className="mt-2 text-3xl font-semibold text-white md:text-4xl">{assistantName} chat workspace</h2>
					</div>
					<div className="flex flex-wrap gap-2 text-xs uppercase tracking-[0.3em] text-slate-400">
						<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">LLM</span>
						<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Prompting</span>
						<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Streaming</span>
						<span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">Memory</span>
					</div>
				</div>
			</div>

			<div className="grid gap-0 lg:grid-cols-[1.25fr_0.75fr]">
				<section className="border-b border-white/10 lg:border-b-0 lg:border-r">
					<div className="max-h-[55vh] space-y-4 overflow-y-auto px-6 py-6 md:px-8">
						{messages.map((message) => (
							<div
								key={message.id}
								className={`max-w-[92%] rounded-[1.5rem] border px-4 py-4 md:max-w-[80%] ${
									message.role === 'assistant'
										? 'border-cyan-300/15 bg-cyan-300/8 text-slate-100'
										: 'ml-auto border-white/10 bg-white/6 text-white'
								}`}
							>
								<p className="text-[11px] uppercase tracking-[0.35em] text-slate-400">
									{message.role === 'assistant' ? 'Assistant' : 'You'}
								</p>
								<p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-100">{message.content}</p>
							</div>
						))}
					</div>

					<form onSubmit={handleSubmit} className="border-t border-white/10 p-4 md:p-6">
						<label className="mb-2 block text-xs uppercase tracking-[0.35em] text-slate-400">Prompt</label>
						<textarea
							value={prompt}
							onChange={(event) => setPrompt(event.target.value)}
							rows={4}
							className="w-full rounded-[1.25rem] border border-white/10 bg-slate-950/70 px-4 py-3 text-sm leading-7 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-300/40"
							placeholder="Ask about LLMs, prompt engineering, streaming, tool calling, memory, or RAG..."
						/>
						<div className="mt-4 flex flex-wrap items-center gap-3">
							<button
								type="submit"
								disabled={!canSend}
								className="rounded-2xl bg-cyan-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:opacity-50"
							>
								{streaming ? 'Send and stream' : 'Send message'}
							</button>
							<label className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-slate-200">
								<input
									type="checkbox"
									checked={streaming}
									onChange={(event) => setStreaming(event.target.checked)}
									className="h-4 w-4 rounded border-white/20 bg-slate-950 text-cyan-300"
								/>
								Stream response
							</label>
							<p className="text-xs uppercase tracking-[0.3em] text-slate-500">{status}</p>
						</div>
						{error ? <p className="mt-3 text-sm text-rose-200">{error}</p> : null}
					</form>
				</section>

				<aside className="space-y-4 px-6 py-6 md:px-8">
					<div className="rounded-[1.4rem] border border-white/10 bg-white/5 p-4">
						<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Architecture</p>
						<div className="mt-4 space-y-3 text-sm leading-7 text-slate-300">
							<p>LLM: local fallback service with a clear provider seam for future API keys.</p>
							<p>Memory: conversation turns are persisted in backend/data/conversation-memory.json.</p>
							<p>RAG: README and docs Markdown files are ranked with a local vector search.</p>
							<p>Streaming: the same answer can be emitted as a text stream.</p>
							<p>Assistant: {assistantName}</p>
							<p>Model: {modelName}</p>
							<p>Style: {responseLength}</p>
						</div>
					</div>

					<div className="rounded-[1.4rem] border border-white/10 bg-white/5 p-4">
						<p className="text-xs uppercase tracking-[0.35em] text-slate-400">Retrieval</p>
						{metadata ? (
							<div className="mt-4 space-y-4 text-sm text-slate-300">
								<p>Focus: {metadata.focus}</p>
								<p>Provider: {metadata.provider}</p>
								<p>Model: {metadata.model}</p>
								<p>Tool hints: {metadata.toolSuggestions?.length ? metadata.toolSuggestions.join(', ') : 'none'}</p>
								<div>
									<p className="mb-2 text-xs uppercase tracking-[0.3em] text-slate-500">Memory Matches</p>
									<div className="space-y-2">
										{metadata.memoryMatches?.length ? metadata.memoryMatches.map((entry) => (
											<div key={entry.source} className="rounded-2xl border border-white/10 bg-slate-950/40 p-3 text-xs leading-6 text-slate-400">
												<p className="uppercase tracking-[0.25em] text-cyan-200/70">{entry.source}</p>
												<p className="mt-2">{entry.text}</p>
											</div>
										)) : <p className="text-slate-500">No memory match yet.</p>}
									</div>
								</div>
								<div>
									<p className="mb-2 text-xs uppercase tracking-[0.3em] text-slate-500">Project Matches</p>
									<div className="space-y-2">
										{metadata.knowledgeMatches?.length ? metadata.knowledgeMatches.map((entry) => (
											<div key={entry.source} className="rounded-2xl border border-white/10 bg-slate-950/40 p-3 text-xs leading-6 text-slate-400">
												<p className="uppercase tracking-[0.25em] text-cyan-200/70">{entry.source}</p>
												<p className="mt-2">{entry.text}</p>
											</div>
										)) : <p className="text-slate-500">No document match yet.</p>}
									</div>
								</div>
							</div>
						) : (
							<p className="mt-4 text-sm leading-7 text-slate-400">Send a question to inspect the retrieval metadata and memory path.</p>
						)}
					</div>
				</aside>
			</div>
		</div>
	);
}