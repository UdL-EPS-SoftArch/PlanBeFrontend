Feature: Errores, carga y estados vacíos

  Scenario: Una ruta que no existe muestra la página 404 de PlanBe
    When I open the page "/esta-pagina-no-existe"
    Then I should see the heading "No hemos encontrado esta página"
    And I should see the link "Volver al inicio" in the page
    And I should see the link "Entrar" in the navigation bar

  Scenario: Un perfil inexistente explica qué ha pasado
    Given I register the user "visitante" with password "Azqw4321"
    And I am signed in as the user "visitante"
    When I open the page "/users/no-existe-este-usuario"
    Then I should see the message "No hemos encontrado este perfil"

  Scenario: Si el servidor no responde, la sección muestra un error en lugar de quedarse en blanco
    Given a public meetup created by a test user
    And the backend is unreachable from the browser
    When I open the meetup detail page as the owner
    Then I should see the error "No se han podido cargar las valoraciones" with a retry button
