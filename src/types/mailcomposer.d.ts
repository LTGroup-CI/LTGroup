declare module "mailcomposer" {
  const MailComposer: new (options: Record<string, unknown>) => {
    compile(): {
      build(callback: (error: Error | null, message: Buffer) => void): void;
    };
  };
  export default MailComposer;
}
