import { AvaliadorSintatico } from "../avaliador-sintatico/avaliador-sintatico";
import { ProgramaResolvidoInterface } from "../interfaces/programa-resolvido-interface";
import { TemporizadorFaseInterface } from "../interfaces/temporizador-fase-interface";
import { Lexador } from "../lexador/lexador";
import { ResolvedorPrePassagem } from "./resolvedor-pre-passagem";
import { ValidadorControleFluxo } from "./validador-controle-fluxo";

export interface OpcoesPipelineResolucao {
    modoEstrito?: boolean;
}

/**
 * Orquestra o pipeline completo do frontend até `ProgramaResolvidoInterface`,
 * medindo o tempo de cada fase para diagnósticos e preparando o contrato comum
 * para o interpretador AST e futuro backend LLVM.
 */
export class PipelineResolucao {
    /**
     * Executa análise léxica, sintática, resolução de tipos/globais e validação de fluxo.
     * @param linhas Linhas do código-fonte em Português Puro.
     * @param opcoes Opções de execução do pipeline (ex.: `modoEstrito`).
     */
    executar(linhas: string[], opcoes: OpcoesPipelineResolucao = {}): ProgramaResolvidoInterface {
        const temporizadores: TemporizadorFaseInterface[] = [];

        const t0 = performance.now();
        const lexador = new Lexador();
        const { simbolos, erros: errosLexicos } = lexador.mapear(linhas);
        temporizadores.push({ fase: 'Tempo de carregamento', duracaoMs: performance.now() - t0 });

        const t1 = performance.now();
        const avaliador = new AvaliadorSintatico();
        const declaracoes = avaliador.analisar(simbolos);
        temporizadores.push({ fase: 'Análise sintática e catalogação', duracaoMs: performance.now() - t1 });

        const t2 = performance.now();
        const resolvedor = new ResolvedorPrePassagem();
        const resultadoPre = resolvedor.resolver(declaracoes);
        temporizadores.push({ fase: 'Resolução de tipos e globais', duracaoMs: performance.now() - t2 });

        const t3 = performance.now();
        const validador = new ValidadorControleFluxo();
        const resultadoFluxo = validador.validar(declaracoes, opcoes.modoEstrito ?? false);
        temporizadores.push({ fase: 'Validação de fluxo e externas', duracaoMs: performance.now() - t3 });

        const erros = [
            ...errosLexicos.map(e => e.mensagem),
            ...avaliador.erros.map(e => e.message),
            ...resultadoPre.erros,
            ...resultadoFluxo.erros
        ];

        return {
            declaracoes,
            tipos: resultadoPre.tipos,
            globais: resultadoPre.globais,
            catalogoRotinas: avaliador.obterCatalogoRotinas(),
            externas: resultadoFluxo.externas,
            erros,
            temporizadores
        };
    }
}
