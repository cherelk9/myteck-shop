interface Statement {
  bind(...values: unknown[]): Statement;
}
interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<unknown>;
}
interface Env { DB: Database }

export default {
  async scheduled(_event: unknown, env: Env): Promise<void> {
    await env.DB.batch([
      env.DB.prepare("DELETE FROM messages WHERE created_at <= datetime('now','-24 hours')"),
      env.DB.prepare("DELETE FROM conversations WHERE last_message_at <= datetime('now','-24 hours') AND NOT EXISTS (SELECT 1 FROM messages WHERE messages.conversation_id=conversations.id)"),
      env.DB.prepare("DELETE FROM notifications WHERE type='new_message' AND created_at <= datetime('now','-24 hours')"),
      env.DB.prepare("DELETE FROM conversation_typing WHERE typing_until <= datetime('now')")
    ]);
  }
};
