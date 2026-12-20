Feature: Límites de longitud y errores al guardar
  In order to know why something could not be saved
  As a signed-in user
  I want forms to stop at the length the server accepts and errors to say what went wrong

  Scenario: La descripción del grupo no admite más de 500 caracteres
    Given I am signed in as a group owner
    When I open the page "/groups/new"
    And I type 510 characters in the field "description"
    Then the field "description" should have 500 characters
    And the counter "description-count" should show "500 / 500"

  Scenario: Los campos cortos también cuentan los caracteres
    Given I am signed in as a group owner
    When I open the page "/groups/new"
    Then the counter "name-count" should show "0 / 255"
    When I type 260 characters in the field "name"
    Then the field "name" should have 255 characters
    And the counter "name-count" should show "255 / 255"

  Scenario: La quedada cuenta los caracteres del título y de la ubicación
    Given I am signed in as a new meetup creator
    When I open the page "/meetups/new"
    And I type 12 characters in the field "title"
    And I type 300 characters in the field "locationAddress"
    Then the counter "title-count" should show "12 / 255"
    And the counter "locationAddress-count" should show "255 / 255"

  Scenario: Un mensaje de chat no admite más de 500 caracteres
    Given a public meetup created by a test user
    And a registered visitor
    And the visitor joins the meetup
    When I open the meetup detail page as the visitor
    And I type 510 characters in the field "message-text"
    Then the field "message-text" should have 500 characters
    And the counter "message-count" should show "500 / 500"

  Scenario Outline: Al guardar un grupo, el error dice qué ha pasado de verdad (<caso>)
    Given I am signed in as a group owner
    And the server will answer the new group with the error "<caso>"
    When I open the page "/groups/new"
    And I fill the group form with valid data
    And I submit the group form
    Then I should see the group form error "<mensaje>"

    Examples:
      | caso             | mensaje                                                                             |
      | duplicado        | Ya existe un elemento con esos datos.                                               |
      | genérico         | No se ha podido guardar. Revisa que los textos no sean demasiado largos.            |
      | texto largo      | Hay algún texto demasiado largo. Acórtalo e inténtalo de nuevo.                     |
      | regla de negocio | Ahora no se puede hacer esta acción. Recarga la página para ver el estado actual.   |

  # Hasta PlanBeBackend#118 la columna es varchar(255) y el backend responde 400.
  @pendiente-backend
  Scenario: Un grupo con una descripción de 500 caracteres se guarda
    Given I am signed in as a group owner
    When I open the page "/groups/new"
    And I fill the group form with valid data
    And I type 500 characters in the field "description"
    And I submit the group form
    Then I should be on the created group detail page
    And I should see the 500 characters I typed
