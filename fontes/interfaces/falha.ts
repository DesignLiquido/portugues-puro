/** Uma falha de leitura ou de execução, localizada no seu arquivo. */
export interface Falha {
    etapa: 'lexador' | 'avaliador' | 'execução';
    arquivo?: string;
    linha?: number;
    mensagem: string;
    trecho?: string;
}
