import { Lexador } from "../../fontes/lexador/lexador";
import { AvaliadorSintatico } from "../../fontes/avaliador-sintatico/avaliador-sintatico";
import { CatalogoRotinas } from "../../fontes/avaliador-sintatico/catalogo-rotinas";
import { Chamada } from "../../fontes/declaracoes/chamada";
import { DefinicaoRotina } from "../../fontes/declaracoes/rotina";
import { Se } from "../../fontes/declaracoes/se";
import { ChamadaDecisor } from "../../fontes/construtos/chamada-decisor";

describe('CatalogoRotinas e Chamada Canônica', () => {
    let lexador: Lexador;
    let avaliadorSintatico: AvaliadorSintatico;

    beforeEach(() => {
        lexador = new Lexador();
        avaliadorSintatico = new AvaliadorSintatico();
    });

    it('atribui rotinaId e preenche chamadaCanonica em chamadas inequívocas', () => {
        const codigo = [
            'Rotina para que se duplique um número:',
            '  Adicione o número ao número.',
            '',
            'Atribua 5 para um número.',
            'Duplique o número.'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliadorSintatico.analisar(simbolos);

        const rotina = declaracoes.find(d => d instanceof DefinicaoRotina) as DefinicaoRotina;
        const chamada = declaracoes.find(d => d instanceof Chamada) as Chamada;

        expect(rotina).toBeDefined();
        expect(rotina.id).toBeTruthy();
        expect(chamada).toBeDefined();
        expect(chamada.chamadaCanonica).toBeDefined();
        expect(chamada.chamadaCanonica?.rotinaId).toBe(rotina.id);
        expect(chamada.chamadaCanonica?.argumentos).toHaveLength(1);
    });

    it('agrupa cabeçalhos alternativos (;) sob o mesmo rotinaId no catálogo', () => {
        const codigo = [
            'Rotina para que se incremente um número;',
            'Rotina para que se avance um número:',
            '  Adicione 1 ao número.',
            '',
            'Atribua 0 para um número.',
            'Avance o número.'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliadorSintatico.analisar(simbolos);
        const catalogo = avaliadorSintatico.obterCatalogoRotinas();
        const rotina = declaracoes.find(d => d instanceof DefinicaoRotina) as DefinicaoRotina;
        const chamada = declaracoes.find(d => d instanceof Chamada) as Chamada;

        const entrada = catalogo.obterPorId(rotina.id);
        expect(entrada).toBeDefined();
        expect(entrada?.assinaturas).toHaveLength(2);
        expect(entrada?.assinaturas[0].alternativo).toBe(false);
        expect(entrada?.assinaturas[1].alternativo).toBe(true);
        expect(chamada.chamadaCanonica?.rotinaId).toBe(rotina.id);
    });

    it('preenche chamadaCanonica em ChamadaDecisor preservando negação', () => {
        const codigo = [
            'Função para que se determine se um número é positivo:',
            '  Se o número for maior do que 0, diga sim.',
            '  Diga não.',
            '',
            'Atribua 1 para um número.',
            'Se o número não for positivo, escreva "não".'
        ];

        const { simbolos } = lexador.mapear(codigo);
        const declaracoes = avaliadorSintatico.analisar(simbolos);
        const rotina = declaracoes.find(d => d instanceof DefinicaoRotina) as DefinicaoRotina;
        const seDecl = declaracoes.find(d => d instanceof Se) as Se;
        const decisor = seDecl.condicao as ChamadaDecisor;

        expect(decisor.chamadaCanonica).toBeDefined();
        expect(decisor.chamadaCanonica?.rotinaId).toBe(rotina.id);
        expect(decisor.chamadaCanonica?.negada).toBe(true);
    });

    it('detecta ciclos em referências Empregue entre rotinas', () => {
        const catalogo = new CatalogoRotinas();
        const r1 = new DefinicaoRotina(1, false);
        const r2 = new DefinicaoRotina(4, false);
        const r3 = new DefinicaoRotina(7, false);

        const id1 = catalogo.registrarRotina(r1);
        const id2 = catalogo.registrarRotina(r2);
        const id3 = catalogo.registrarRotina(r3);

        catalogo.registrarEmprego(id1, id2);
        catalogo.registrarEmprego(id2, id3);
        expect(catalogo.detectarCicloEmprego()).toBeNull();

        catalogo.registrarEmprego(id3, id1);
        const ciclo = catalogo.detectarCicloEmprego();
        expect(ciclo).not.toBeNull();
        expect(ciclo).toEqual([id1, id2, id3, id1]);
    });
});
