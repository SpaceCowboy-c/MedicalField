
export const openApiDocument = {
    openapi: "3.0.3",

    info: {
        title: "MedicalField - Serviço de Autenticação",
        description: "Documentação da API responsável pela autenticação dos profissionais.",
        version: "1.0.0"
    },

    servers: [
        {
            url: "http://177.44.248:8082",
            description: "Servidor local de autenticação"
        }
    ],

    paths: {
        "/health": {
            get: {
                summary: "Verificar funcionamento do serviço",
                responses: {
                    "200": {
                        description: "Serviço funcionando corretamente"
                    }
                }
            }
        },

        "/auth/login": {
            post: {
                summary: "Realizar login",
                description: "Autentica o profissional e retorna um token JWT.",

                requestBody: {
                    required: true,
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                required: ["email", "senha"],
                                properties: {
                                    email: {
                                        type: "string",
                                        example: "profissional@email.com"
                                    },
                                    senha: {
                                        type: "string",
                                        format: "password",
                                        example: "123456"
                                    }
                                }
                            }
                        }
                    }
                },

                responses: {
                    "200": {
                        description: "Login realizado com sucesso"
                    },
                    "400": {
                        description: "Email ou senha não informados"
                    },
                    "401": {
                        description: "Credenciais inválidas"
                    },
                    "500": {
                        description: "Erro interno"
                    }
                }
            }
        }
    }
};
