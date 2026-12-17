import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { ValidadorControleFluxo } from "../../fontes/resolvedor/validador-controle-fluxo";
import { DefinicaoRotina } from "../../fontes/declaracoes/rotina";
import { Se } from "../../fontes/declaracoes/se";
import { Literal } from "../../fontes/construtos/literal";
import { Simbolo } from "../../fontes/simbolo";
import tiposDeSimbolos from "../../fontes/tipos-de-simbolos";

describe('ValidadorControleFluxo (decisoras, externas e --strict)', () => {
    let lexador: Lexador;
    let avaliador: AvaliadorSintatico;
    let validador: ValidadorControleFluxo;

    beforeEach(() => {
        lexador = new Lexador();
        avaliador = new AvaliadorSintatico();
        validador = new ValidadorControleFluxo();
    });

    it('classifica rotinas decisoras e rejeita palavra "não" no cabeçalho', () => {
        const codigo = [
            'Função para que se determine se um número não é zero:',
            '  Diga sim.'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliador.analisar(simbolos);
        const rotina = declaracoes.find(d => d instanceof DefinicaoRotina) as DefinicaoRotina;

        expect(rotina.tipoRotina).toBe('decisora');
        const resultado = validador.validar(declaracoes);
        expect(resultado.erros.some(e => e.includes("'não'"))).toBe(true);
    });

    it('permite Se aninhado no modo padrão e bloqueia no modo --strict', () => {
        const sim = new Simbolo(tiposDeSimbolos.SIM, 'sim', true, 1, 0);
        const seInterno = new Se(2, new Literal(sim, true), []);
        const seExterno = new Se(1, new Literal(sim, true), [seInterno]);

        expect(validador.validar([seExterno], false).erros).toHaveLength(0);
        const estrito = validador.validar([seExterno], true);
        expect(estrito.erros.some(e => e.includes('aninhamento de condicionais'))).toBe(true);
    });

    it('coleta declarações externas Processe (DLLs)', () => {
        const codigo = [
            'Atribua 0 para um número.',
            'Processe "kernel32.dll" "MulDiv" com 2 e 3 e 1 retornando o número.'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliador.analisar(simbolos);
        const resultado = validador.validar(declaracoes);

        expect(resultado.erros).toHaveLength(0);
        expect(resultado.externas).toEqual([
            {
                biblioteca: 'kernel32.dll',
                funcao: 'MulDiv',
                aridade: 3,
                linha: 2
            }
        ]);
    });
});
