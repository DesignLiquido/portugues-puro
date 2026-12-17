import { ComentarioFormatador } from "./comentario-formatador";

/** Uma sentença do código: uma declaração, um cabeçalho, uma instrução ou um comentário sozinho. */
export interface SentencaFormatador {
    /** O texto numa linha só, sem o terminador e sem os comentários de linha. */
    texto: string;
    /** O sinal que encerra a sentença, ou '' no fim do arquivo e em comentários sozinhos. */
    terminador: '.' | ';' | ':' | ',' | '';
    comentarios: ComentarioFormatador[];
    /** Coluna da primeira palavra, depois de trocar tabulações por 2 espaços. */
    coluna: number;
    linhasEmBrancoAntes: number;
    /** Se a sentença é só um comentário numa linha própria. */
    soComentario: boolean;
}
