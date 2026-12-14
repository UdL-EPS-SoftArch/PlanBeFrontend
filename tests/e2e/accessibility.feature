Feature: Accesibilidad y diseño responsive

  Scenario: El enlace para saltar al contenido es lo primero al tabular
    Given I open the main page
    When I press "Tab"
    Then the focused element should be the link "Saltar al contenido"
    When I press "Enter"
    Then the focus should be on the main content

  Scenario: Entro en PlanBe solo con el teclado
    Given I open the login page
    When I log in as "demo" using only the keyboard
    Then I should see the user page for "demo"

  Scenario: El menú móvil atrapa el foco y se cierra con Escape
    Given I use a 375px wide screen
    And I open the main page
    When I open the mobile menu
    And I press "Tab" 10 times
    Then the focus should still be inside the mobile menu
    When I press "Escape"
    Then the mobile menu should be closed
    And the focus should be back on the button "Abrir menú"

  Scenario Outline: Sin scroll horizontal en <width>px
    Given I use a <width>px wide screen
    Then the pages "/, /meetups, /groups, /login, /users/register" should not scroll horizontally
    And every image on those pages should have an alt text

    Examples:
      | width |
      | 375   |
      | 768   |
      | 1280  |
