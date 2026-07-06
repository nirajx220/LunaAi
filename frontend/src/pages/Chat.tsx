import AIChatPanel from '../components/pages/AIChatPanel';
import type { AssistantSettings } from '../types';

export default function Chat({ settings }: { settings: AssistantSettings }) {
	return <AIChatPanel assistantName={settings.assistantName} modelName={settings.model} responseLength={settings.responseLength} />;
}
