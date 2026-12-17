import { DefinicaoRotina } from "../declaracoes/rotina";
import { Cabecalho } from "../interfaces/cabecalho";
import { AssinaturaCabecalhoInterface } from "../interfaces/assinatura-cabecalho-interface";
import { EntradaCatalogoRotinasInterface } from "../interfaces/entrada-catalogo-rotinas-interface";

/**
 * Catálogo central de rotinas e assinaturas de cabeçalho coletadas na primeira
 * passagem do avaliador sintático.
 *
 * Mantém índices separados para procedimentos (indexados pela primeira palavra
 * normalizada) e funções decisoras, além do grafo de referências "Empregue"
 * para detecção de ciclos.
 */
export class CatalogoRotinas {
    private sequenciaId = 0;
    private entradasPorId: Map<string, EntradaCatalogoRotinasInterface> = new Map();
    private procedimentosPorPrimeiraPalavra: Map<string, Cabecalho[]> = new Map();
    private procedimentosSemPalavraInicial: Cabecalho[] = [];
    private decisoras: Cabecalho[] = [];
    private normalizar: (lexema: string) => string;

    /**
     * Cria um novo catálogo de rotinas.
     * @param normalizar Função opcional para normalização de palavras-chave e verbos.
     */
    constructor(normalizar: (lexema: string) => string = (lexema) => lexema) {
        this.normalizar = normalizar;
    }

    /**
     * Limpa todas as rotinas e índices registrados.
     */
    limpar(): void {
        this.sequenciaId = 0;
        this.entradasPorId.clear();
        this.procedimentosPorPrimeiraPalavra.clear();
        this.procedimentosSemPalavraInicial = [];
        this.decisoras = [];
    }

    /**
     * Registra uma definição de rotina e todos os seus cabeçalhos (principal e alternativos).
     * @param rotina Definição de rotina a ser catalogada.
     * @returns O identificador único atribuído à rotina.
     */
    registrarRotina(rotina: DefinicaoRotina): string {
        const rotinaId = rotina.id || `rotina_${++this.sequenciaId}`;
        rotina.id = rotinaId;

        const assinaturas: AssinaturaCabecalhoInterface[] = rotina.cabecalhos.map((cabecalho, indice) => {
            this.indexarCabecalho(cabecalho);
            return {
                rotinaId,
                alternativo: indice > 0,
                eFuncao: rotina.eFuncao,
                unidades: cabecalho.unidades,
                parametros: cabecalho.parametros,
                texto: cabecalho.texto
            };
        });

        this.entradasPorId.set(rotinaId, {
            rotinaId,
            rotina,
            assinaturas,
            empregos: [...rotina.empregos]
        });

        return rotinaId;
    }

    /**
     * Indexa um cabeçalho individual para consulta rápida durante o casamento de chamadas.
     * @param cabecalho Cabeçalho a ser indexado.
     */
    private indexarCabecalho(cabecalho: Cabecalho): void {
        if (cabecalho.rotina.eFuncao) {
            this.decisoras.push(cabecalho);
            return;
        }

        const primeira = cabecalho.unidades[0];
        if (primeira && primeira.tipo === 'palavra') {
            const chave = this.normalizar(primeira.lexema);
            const lista = this.procedimentosPorPrimeiraPalavra.get(chave) ?? [];
            lista.push(cabecalho);
            this.procedimentosPorPrimeiraPalavra.set(chave, lista);
        } else {
            this.procedimentosSemPalavraInicial.push(cabecalho);
        }
    }

    /**
     * Retorna os cabeçalhos candidatos para uma possível chamada a partir da primeira palavra.
     * @param eFuncao Indica se a busca é por funções decisoras (`true`) ou procedimentos (`false`).
     * @param primeiraPalavra Lexema inicial no ponto de chamada.
     * @returns Lista de cabeçalhos potencialmente compatíveis.
     */
    obterCabecalhosCandidatos(eFuncao: boolean, primeiraPalavra?: string): Cabecalho[] {
        if (eFuncao) {
            return this.decisoras;
        }

        if (!primeiraPalavra) {
            return this.procedimentosSemPalavraInicial;
        }

        const chave = this.normalizar(primeiraPalavra);
        const porPalavra = this.procedimentosPorPrimeiraPalavra.get(chave) ?? [];
        if (this.procedimentosSemPalavraInicial.length === 0) {
            return porPalavra;
        }

        return [...porPalavra, ...this.procedimentosSemPalavraInicial];
    }

    /**
     * Registra uma dependência "Empregue" entre duas rotinas.
     * @param rotinaOrigemId Identificador da rotina que utiliza a diretiva "Empregue".
     * @param rotinaDestinoId Identificador da rotina referenciada.
     */
    registrarEmprego(rotinaOrigemId: string, rotinaDestinoId: string): void {
        const entrada = this.entradasPorId.get(rotinaOrigemId);
        if (!entrada) return;

        if (!entrada.empregos.includes(rotinaDestinoId)) {
            entrada.empregos.push(rotinaDestinoId);
            if (!entrada.rotina.empregos.includes(rotinaDestinoId)) {
                entrada.rotina.empregos.push(rotinaDestinoId);
            }
        }
    }

    /**
     * Verifica se há ciclos nas referências "Empregue" entre rotinas.
     * @returns Lista de identificadores envolvidos no ciclo, ou `null` se não houver ciclo.
     */
    detectarCicloEmprego(): string[] | null {
        const estado = new Map<string, 'visitando' | 'visitado'>();
        const caminho: string[] = [];

        const visitar = (id: string): string[] | null => {
            const atual = estado.get(id);
            if (atual === 'visitando') {
                const inicioCiclo = caminho.indexOf(id);
                return inicioCiclo >= 0 ? [...caminho.slice(inicioCiclo), id] : [id];
            }
            if (atual === 'visitado') return null;

            estado.set(id, 'visitando');
            caminho.push(id);

            const entrada = this.entradasPorId.get(id);
            if (entrada) {
                for (const destino of entrada.empregos) {
                    const ciclo = visitar(destino);
                    if (ciclo) return ciclo;
                }
            }

            caminho.pop();
            estado.set(id, 'visitado');
            return null;
        };

        for (const id of this.entradasPorId.keys()) {
            const ciclo = visitar(id);
            if (ciclo) return ciclo;
        }

        return null;
    }

    /**
     * Obtém uma entrada do catálogo pelo identificador da rotina.
     * @param rotinaId Identificador único da rotina.
     */
    obterPorId(rotinaId: string): EntradaCatalogoRotinasInterface | undefined {
        return this.entradasPorId.get(rotinaId);
    }

    /**
     * Lista todas as entradas catalogadas na ordem de registro.
     */
    listarEntradas(): EntradaCatalogoRotinasInterface[] {
        return Array.from(this.entradasPorId.values());
    }
}
