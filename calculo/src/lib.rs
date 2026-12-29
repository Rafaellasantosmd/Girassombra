//! Cálculo do lado do ônibus com menos sol.
//!
//! Aqui só estão os tipos da resposta, iguais ao contrato em `site/calculo.js`.
//! As contas ainda não existem. A ordem sugerida é a das tarefas do plano:
//!
//! - 2.1 direção do ônibus entre dois pontos
//! - 2.2 altura e direção do sol
//! - 2.3 lado do sol em um segmento
//! - 2.4 soma do trajeto
//! - 2.5 recomendação

/// Lado em que o sol bate em um trecho.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LadoDoSol {
    Esquerdo,
    Direito,
    Nenhum,
}

/// Onde a pessoa deve sentar.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Recomendacao {
    Esquerdo,
    Direito,
    TantoFaz,
    SemSol,
    SemDados,
}

/// Uma parte da viagem com o sol sempre do mesmo lado.
#[derive(Debug, Clone, PartialEq)]
pub struct Trecho {
    /// Parte do tempo de viagem, de 0 a 1. A soma de todos dá 1.
    pub fracao: f64,
    pub sol: LadoDoSol,
}

/// O que o site precisa receber.
#[derive(Debug, Clone, PartialEq)]
pub struct Resultado {
    pub lado: Recomendacao,
    /// Parte da viagem com sol na esquerda, de 0 a 1.
    pub sol_esquerdo: f64,
    /// Parte da viagem com sol na direita, de 0 a 1.
    pub sol_direito: f64,
    /// Na ordem da viagem.
    pub trechos: Vec<Trecho>,
}
